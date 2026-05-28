import 'dotenv/config';
import OAuth from 'oauth-1.0a';
import crypto from 'crypto';
import axios from 'axios';
import http from 'http';
import open from 'open';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH  = path.join(__dirname, '.env');

// URL canônica para cálculo de assinatura (conforme docs FatSecret)
const SIGN_BASE        = 'https://www.fatsecret.com/oauth';
// URL real do servidor (www foi migrado para Webflow; foods é o servidor legado)
const REQUEST_TOKEN_URL = 'https://foods.fatsecret.com/oauth/request_token';
const AUTHORIZE_URL     = 'https://foods.fatsecret.com/oauth/authorize';
const ACCESS_TOKEN_URL  = 'https://foods.fatsecret.com/oauth/access_token';
const CALLBACK_URL      = 'http://localhost:8765/callback';

function makeOAuth() {
  return new OAuth({
    consumer: {
      key:    process.env.FATSECRET_CONSUMER_KEY,
      secret: process.env.FATSECRET_CONSUMER_SECRET,
    },
    signature_method: 'HMAC-SHA1',
    hash_function(base, key) {
      return crypto.createHmac('sha1', key).update(base).digest('base64');
    },
  });
}

function writeEnv(token, tokenSecret) {
  let content = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  const set = (key, value) => {
    const re = new RegExp(`^${key}=.*`, 'm');
    content = re.test(content)
      ? content.replace(re, `${key}=${value}`)
      : content + `\n${key}=${value}`;
  };
  set('OAUTH_TOKEN', token);
  set('OAUTH_TOKEN_SECRET', tokenSecret);
  fs.writeFileSync(ENV_PATH, content);
}

// POST com params no body — assinatura usa URL canônica www, request vai para foods
async function oauthPost(signUrl, postUrl, data, token) {
  const oauth  = makeOAuth();
  const params = oauth.authorize({ url: signUrl, method: 'POST', data }, token);
  const body   = new URLSearchParams({ ...params, ...data }).toString();
  const res    = await axios.post(postUrl, body, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return res.data;
}

function waitForVerifier() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url      = new URL(req.url, 'http://localhost:8765');
      const verifier = url.searchParams.get('oauth_verifier');

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      if (verifier) {
        res.end('<h2>✅ Autorizado! Pode fechar esta aba e voltar ao terminal.</h2>');
        server.close();
        resolve({ verifier });
      } else {
        res.end('<h2>❌ Acesso negado. Feche e tente novamente.</h2>');
        server.close();
        reject(new Error('Acesso negado pelo usuário'));
      }
    });
    server.listen(8765);
    server.on('error', reject);
  });
}

async function main() {
  if (!process.env.FATSECRET_CONSUMER_KEY || !process.env.FATSECRET_CONSUMER_SECRET) {
    console.error('❌ FATSECRET_CONSUMER_KEY e FATSECRET_CONSUMER_SECRET não encontrados no .env');
    process.exit(1);
  }

  if (process.env.OAUTH_TOKEN && process.env.OAUTH_TOKEN_SECRET) {
    console.log('✓ Tokens já configurados no .env. Nada a fazer.');
    console.log('  Para reautenticar, apague OAUTH_TOKEN e OAUTH_TOKEN_SECRET do .env e rode novamente.');
    process.exit(0);
  }

  // Passo 1: obter request token
  console.log('🔄 Obtendo request token...');
  const reqRaw = await oauthPost(
    `${SIGN_BASE}/request_token`,
    REQUEST_TOKEN_URL,
    { oauth_callback: CALLBACK_URL },
  );
  const reqParams          = new URLSearchParams(String(reqRaw));
  const requestToken       = reqParams.get('oauth_token');
  const requestTokenSecret = reqParams.get('oauth_token_secret');

  if (!requestToken) throw new Error(`Falha ao obter request token: ${reqRaw}`);

  // Passo 2: redirecionar usuário para autorizar
  const authorizeUrl = `${AUTHORIZE_URL}?oauth_token=${requestToken}`;
  console.log('\n🌐 Abrindo navegador para autorizar o acesso ao FatSecret...');
  console.log(`   ${authorizeUrl}\n`);
  await open(authorizeUrl);

  // Passo 3: aguardar callback com verifier
  console.log('⏳ Aguardando autorização no navegador...');
  const { verifier } = await waitForVerifier();

  // Passo 4: trocar por access token
  console.log('🔑 Trocando tokens...');
  const accRaw = await oauthPost(
    `${SIGN_BASE}/access_token`,
    ACCESS_TOKEN_URL,
    { oauth_verifier: verifier },
    { key: requestToken, secret: requestTokenSecret },
  );
  const accParams        = new URLSearchParams(String(accRaw));
  const oauthToken       = accParams.get('oauth_token');
  const oauthTokenSecret = accParams.get('oauth_token_secret');

  if (!oauthToken) throw new Error(`Falha ao obter access token: ${accRaw}`);

  writeEnv(oauthToken, oauthTokenSecret);
  console.log('\n✅ Autenticação concluída! Tokens salvos no .env');
  console.log('   Agora gere relatórios com: node index.js --from AAAA-MM-DD --to AAAA-MM-DD');
}

main().catch(err => {
  console.error('❌ Erro:', err.response?.data ?? err.message);
  process.exit(1);
});
