import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const MEAL_LABELS = {
  breakfast: 'Café da Manhã',
  lunch:     'Almoço',
  dinner:    'Jantar',
  other:     'Outros / Lanches',
};

const MEAL_ORDER = ['breakfast', 'lunch', 'dinner', 'other'];

function num(val) { return parseFloat(val) || 0; }

function calcNutrients(entry) {
  return {
    name:    entry.food_entry_name,
    serving: entry.serving_description ?? '',
    cal:     num(entry.calories),
    carb:    num(entry.carbohydrate),
    fiber:   num(entry.fiber),
    prot:    num(entry.protein),
    fat:     num(entry.fat),
    sodium:  num(entry.sodium),
  };
}

function sumNutrients(items) {
  return items.reduce(
    (acc, i) => ({
      cal:    acc.cal    + i.cal,
      carb:   acc.carb   + i.carb,
      fiber:  acc.fiber  + i.fiber,
      prot:   acc.prot   + i.prot,
      fat:    acc.fat    + i.fat,
      sodium: acc.sodium + i.sodium,
    }),
    { cal: 0, carb: 0, fiber: 0, prot: 0, fat: 0, sodium: 0 }
  );
}

function round1(n) { return Math.round(n * 10) / 10; }

function formatNutrients(n) {
  return {
    cal:    Math.round(n.cal),
    carb:   `${round1(n.carb)}g`,
    fiber:  `${round1(n.fiber)}g`,
    prot:   `${round1(n.prot)}g`,
    fat:    `${round1(n.fat)}g`,
    sodium: `${Math.round(n.sodium)}mg`,
  };
}

export function transform(rawDays) {
  const days = rawDays.map(({ date, entries }) => {
    const byMeal = {};
    for (const key of MEAL_ORDER) byMeal[key] = [];

    for (const entry of entries) {
      const mealKey = (entry.meal ?? entry.eating ?? '').toLowerCase();
      const key = mealKey in byMeal ? mealKey : 'other';
      byMeal[key].push(calcNutrients(entry));
    }

    const meals = MEAL_ORDER
      .filter(key => byMeal[key].length > 0)
      .map(key => ({
        key,
        label:       MEAL_LABELS[key],
        subtotal:    formatNutrients(sumNutrients(byMeal[key])),
        subtotalRaw: sumNutrients(byMeal[key]),
        items:       byMeal[key].map(i => ({
          name:    i.name,
          serving: i.serving,
          cal:     Math.round(i.cal),
          carb:    `${round1(i.carb)}g`,
          fiber:   `${round1(i.fiber)}g`,
          prot:    `${round1(i.prot)}g`,
          fat:     `${round1(i.fat)}g`,
          sodium:  `${Math.round(i.sodium)}mg`,
        })),
      }));

    const totalRaw = sumNutrients(Object.values(byMeal).flat());

    return {
      date,
      dateLabel: format(date, "EEEE, dd/MM/yyyy", { locale: ptBR })
        .replace(/^\w/, c => c.toUpperCase()),
      isEmpty: entries.length === 0,
      meals,
      total:    formatNutrients(totalRaw),
      totalRaw,
    };
  });

  const filledDays = days.filter(d => !d.isEmpty);
  const avg = filledDays.length > 0
    ? formatNutrients(
        Object.fromEntries(
          Object.entries(sumNutrients(filledDays.map(d => d.totalRaw)))
            .map(([k, v]) => [k, v / filledDays.length])
        )
      )
    : null;

  return { days, avg, filledCount: filledDays.length };
}
