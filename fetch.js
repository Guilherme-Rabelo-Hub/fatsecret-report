import 'dotenv/config';
import OAuth from 'oauth-1.0a';
import crypto from 'crypto';
import axios from 'axios';
import { eachDayOfInterval, parseISO } from 'date-fns';

const API_URL = 'https://platform.fatsecret.com/rest/server.api';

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

function toDateInt(date) {
  return Math.floor(date.getTime() / (24 * 60 * 60 * 1000));
}

async function fetchDayEntries(oauth, token, dateInt) {
  const params = {
    method: 'food_entries.get.v2',
    date:   String(dateInt),
    format: 'json',
  };

  const requestData = {
    url:    API_URL + '?' + new URLSearchParams(params).toString(),
    method: 'GET',
  };

  const headers = oauth.toHeader(oauth.authorize(requestData, token));

  const res = await axios.get(API_URL, { params, headers });

  const raw = res.data;
  if (raw.error) throw new Error(`FatSecret API: ${raw.error.message}`);

  const entries = raw.food_entries?.food_entry;
  if (!entries) return [];
  return Array.isArray(entries) ? entries : [entries];
}

export async function fetchRange(fromISO, toISO) {
  if (!process.env.OAUTH_TOKEN || !process.env.OAUTH_TOKEN_SECRET) {
    throw new Error('OAUTH_TOKEN não encontrado. Rode "node auth.js" primeiro.');
  }

  const oauth = makeOAuth();
  const token = {
    key:    process.env.OAUTH_TOKEN,
    secret: process.env.OAUTH_TOKEN_SECRET,
  };

  const days = eachDayOfInterval({ start: parseISO(fromISO), end: parseISO(toISO) });

  const results = [];
  for (const day of days) {
    const dateInt = toDateInt(day);
    const entries = await fetchDayEntries(oauth, token, dateInt);
    results.push({ date: day, dateInt, entries });
    process.stdout.write(`  ✓ ${day.toISOString().slice(0, 10)} — ${entries.length} itens\n`);
  }

  return results;
}
