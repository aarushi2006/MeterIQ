import report from "./sampleForecast.json";

const byId = id => document.getElementById(id);
const methods = Object.keys(report.models);
const fmt = n => n == null ? "—" : n.toFixed(2);
const select = byId("model");
const day = byId("day");
const ranked = methods.sort((a, b) => report.models[a].mae - report.models[b].mae);
for (const name of ranked) select.add(new Option(name, name));
report.days.forEach((label, i) => day.add(new Option(label, i)));
byId("count").textContent = report.test.toLocaleString("en-US") +
  " shared test intervals, ranked by mean absolute error. MAPE uses " +
  report.positive.toLocaleString("en-US") + " positive readings.";

function render() {
  const name = select.value;
  const index = Number(day.value);
  const hours = key => report.hourly[key].slice(index * 24, (index + 1) * 24);
  const actual = hours("Observed");
  const predicted = hours(name);
  const daily = report.daily[index][name];
  byId("metrics").innerHTML = [
    ["Mean absolute error", fmt(daily.mae), "Wh"],
    ["Root mean squared error", fmt(daily.rmse), "Wh"],
    ["Mean absolute % error", fmt(daily.mape), "%"],
  ].map(([label, value, unit]) =>
    `<div>${label}<b>${value} <small>${unit}</small></b></div>`).join("");

  const max = Math.ceil(Math.max(...actual, ...predicted) / 10) * 10 || 10;
  const x = i => 34 + 642 * i / 23;
  const y = v => 210 - v / max * 192;
  const points = series => series.map((v, i) => x(i) + "," + y(v)).join(" ");
  const hour = i => String(i).padStart(2,"0") + ":00";
  byId("plot").innerHTML = `<svg viewBox="0 0 710 250" role="img" aria-label="Observed versus ${name} on ${report.days[index]}. Hourly values below.">
    ${[0,1,2,3,4].map(i => {
      const v = max*i/4;
      return `<path d="M34 ${y(v)}H676" stroke="#dae5ef"/><text x="26" y="${y(v)+5}" text-anchor="end">${v}</text>`;
    }).join("")}
    ${[0,6,12,18,23].map(i => `<text x="${x(i)}" y="238" text-anchor="middle">${hour(i)}</text>`).join("")}
    <polygon points="34,210 ${points(actual)} 676,210" fill="#e9f3ff"/>
    <polyline points="${points(actual)}" stroke="#195bb1"/>
    <polyline points="${points(predicted)}" stroke="#ac4307" stroke-dasharray="7 5"/>
  </svg>`;
  byId("values").innerHTML = actual.map((v,i) =>
    `<tr><th scope="row">${hour(i)}</th><td>${fmt(v)}</td><td>${fmt(predicted[i])}</td></tr>`).join("");
  byId("ranking").innerHTML = ranked.map(key => {
    const m = report.models[key];
    return `<tr class="${key === name ? "selected" : ""}"><th scope="row">${key}</th><td>${fmt(m.mae)}</td><td>${fmt(m.rmse)}</td><td>${fmt(m.mape)}</td></tr>`;
  }).join("");
}

select.addEventListener("change", render);
day.addEventListener("change", render);
render();
