// Success rates in percent. null means unreported, 'pending' means a result is expected.
const scores = [
  { id: 'turn_switch', name: 'Turn Switch', sft: 62, peak: 95.70, ode: 97 },
  { id: 'open_laptop', name: 'Open Laptop', sft: 72, peak: 95.31, ode: 92 },
  { id: 'open_microwave', name: 'Open Microwave', sft: 26, peak: 96.88, ode: 100 },
  { id: 'put_object_cabinet', name: 'Put Object Cabinet', sft: 48, peak: 80.47, ode: 85 },
  { id: 'autobio_transfer_tube', name: 'Autobio Transfer Tube', sft: 16, peak: 30.47, ode: 37 },
  { id: 'put_bottles_dustbin_mobile', name: 'Mobile Put Bottles Dustbin', sft: 66, peak: 'pending', ode: 90 },
  { id: 'place_pizza_oven_mobile', name: 'Mobile Place Pizza Oven', sft: 12, peak: 15.23, ode: 27 },
  { id: 'pour_drink', name: 'Pour Drink', sft: 36, peak: 72.85, ode: 69 },
  { id: 'fold_cloth', name: 'Fold Cloth', sft: 97, peak: null, ode: null },
  { id: 'autobio_screw_loose', name: 'Autobio Screw Loose', sft: 19, peak: null, ode: null },
];

// Compare the same tasks across columns. Only report a mean when the whole group has data.
function averageRates(rows) {
  const mean = key => rows.every(row => Number.isFinite(row[key]))
    ? rows.reduce((sum, row) => sum + row[key], 0) / rows.length
    : null;
  return { count: rows.length, sft: mean('sft'), peak: mean('peak'), ode: mean('ode') };
}

const pairedScores = scores.filter(row => Number.isFinite(row.ode));

// A gain compares independent evaluations on the same task, in percentage points.
function gain(row) {
  return Number.isFinite(row.ode) && Number.isFinite(row.sft) ? row.ode - row.sft : null;
}

function rankScores(rows, key, ascending) {
  const value = key === 'gain' ? gain : row => row[key];
  return [...rows].sort((a, b) => {
    const x = value(a), y = value(b);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return Number.isFinite(y) - Number.isFinite(x);
    }
    return ascending ? x - y : y - x;
  });
}
