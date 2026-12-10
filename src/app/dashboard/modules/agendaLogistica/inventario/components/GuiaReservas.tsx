"use client";

import React from "react";
import { Printer } from "lucide-react";

const CSS = `
.guia {
  --paper: #eef1f3;
  --panel: #e5eaec;
  --panel-2: #dde4e6;
  --ink: #16232b;
  --ink-2: #4d6069;
  --ink-3: #74868e;
  --rule: #c9d4d8;
  --rule-strong: #a8b8bd;
  --accent: #0e5a61;
  --accent-ink: #0a4147;
  --accent-soft: #d3e3e3;

  --amber: #94601a;   --amber-bg: #f4e6ca;  --amber-line: #d9b877;
  --blue: #24558d;    --blue-bg: #d8e3f1;   --blue-line: #94b3d8;
  --violet: #514392;  --violet-bg: #e1dcf2; --violet-line: #a99fd6;
  --green: #326840;   --green-bg: #d7e9db;  --green-line: #8dbd99;
  --grey: #5f6f75;    --grey-bg: #dce3e5;   --grey-line: #b3c0c4;
  --red: #94322a;     --red-bg: #f3dad6;    --red-line: #dda096;

  --display: "Bahnschrift", "DIN Alternate", "DIN Condensed", "Arial Narrow", "Segoe UI", sans-serif;
  --body: Charter, Cambria, Georgia, "Times New Roman", serif;
  --mono: Consolas, "SF Mono", Menlo, ui-monospace, monospace;

  background: var(--paper);
  color: var(--ink);
  font-family: var(--body);
  font-size: 17px;
  line-height: 1.72;
  border: 1px solid var(--rule);
  border-radius: 12px;
  overflow: hidden;
}

:root.dark .guia {
  --paper: #0f1518;
  --panel: #161f23;
  --panel-2: #1c262a;
  --ink: #dde5e7;
  --ink-2: #9aabb1;
  --ink-3: #7b8c92;
  --rule: #2a363b;
  --rule-strong: #3d4c52;
  --accent: #55aeb0;
  --accent-ink: #7cc6c6;
  --accent-soft: #12333a;

  --amber: #dda846;   --amber-bg: #362a13;  --amber-line: #6b5322;
  --blue: #83abdd;    --blue-bg: #16263a;   --blue-line: #2d4a6e;
  --violet: #a99be2;  --violet-bg: #221d38; --violet-line: #453a6b;
  --green: #74bb87;   --green-bg: #152e1d;  --green-line: #2c5738;
  --grey: #93a5ab;    --grey-bg: #222c30;   --grey-line: #3b4a4f;
  --red: #e08575;     --red-bg: #381c17;    --red-line: #6d372e;
}

.guia-wrap { max-width: 74rem; margin: 0 auto; padding: 0 1.5rem 4.5rem; }

.guia .block {
  display: grid;
  grid-template-columns: 4.5rem minmax(0, 66ch);
  gap: 0 2.5rem;
  justify-content: center;
}

.guia .rail { grid-column: 1; padding-top: 0.5rem; text-align: right; }

.guia .col {
  grid-column: 2;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

@media (max-width: 1100px) {
  .guia .block { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .guia .rail { grid-column: 1; text-align: left; padding-top: 0; margin-bottom: 0.5rem; }
  .guia .col { grid-column: 1; }
}

.guia h1, .guia h2, .guia h3, .guia h4 {
  font-family: var(--display);
  font-weight: 600;
  text-wrap: balance;
  line-height: 1.1;
  color: var(--ink);
}

.guia p { text-wrap: pretty; }

.guia a {
  color: var(--accent);
  text-decoration: underline;
  text-decoration-color: var(--rule-strong);
  text-underline-offset: 0.18em;
}
.guia a:hover { color: var(--accent-ink); text-decoration-color: currentColor; }

.guia :focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 2px; }

.guia strong { font-weight: 700; }
.guia em { font-style: italic; }

.guia .eyebrow {
  font-family: var(--display);
  font-size: 0.74rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--accent);
}

.guia .numeral {
  font-family: var(--display);
  font-size: 2.9rem;
  line-height: 0.85;
  color: var(--rule-strong);
  font-variant-numeric: tabular-nums;
  display: block;
}

.guia .numeral-label {
  font-family: var(--display);
  font-size: 0.66rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--ink-3);
  display: block;
  margin-top: 0.4rem;
}

@media (max-width: 1100px) {
  .guia .numeral { font-size: 2rem; display: inline; }
  .guia .numeral-label { display: inline; margin: 0 0 0 0.6rem; }
}

.guia .masthead { border-bottom: 2px solid var(--ink); margin-bottom: 3rem; }
.guia .masthead .block { padding: 2.5rem 0 2rem; }

.guia h1 {
  font-size: clamp(2.1rem, 5vw, 3.2rem);
  letter-spacing: -0.005em;
  margin-bottom: 0.15rem;
}

.guia .standfirst { font-size: 1.14rem; color: var(--ink-2); max-width: 54ch; }

.guia .masthead-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.5rem;
  font-family: var(--display);
  font-size: 0.8rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink-3);
  padding-top: 0.75rem;
  border-top: 1px solid var(--rule);
}

.guia .print-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-left: auto;
  font-family: var(--display);
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink-2);
  padding: 0.3rem 0.65rem;
  border: 1px solid var(--rule);
  border-radius: 4px;
  background: none;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}
.guia .print-btn:hover { color: var(--accent); border-color: var(--accent); }

.guia .toc { margin-bottom: 3.5rem; }

.guia .toc-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 0.1rem 2rem;
}

.guia .toc-list a {
  display: flex;
  gap: 0.75rem;
  align-items: baseline;
  padding: 0.42rem 0;
  border-bottom: 1px solid var(--rule);
  text-decoration: none;
  color: var(--ink);
  font-family: var(--display);
  font-size: 1rem;
  transition: color 0.15s, border-color 0.15s;
}
.guia .toc-list a:hover { color: var(--accent); border-bottom-color: var(--accent); }

.guia .toc-num {
  font-variant-numeric: tabular-nums;
  color: var(--ink-3);
  font-size: 0.82rem;
  min-width: 1.2rem;
}

.guia section { padding-bottom: 3.25rem; }

.guia h2 { font-size: clamp(1.55rem, 3.2vw, 2.05rem); margin-bottom: 0.2rem; }
.guia h3 { font-size: 1.2rem; margin-top: 0.9rem; }
.guia h4 { font-size: 1rem; letter-spacing: 0.02em; margin-top: 0.6rem; }

.guia .lede { font-size: 1.08rem; color: var(--ink-2); }
.guia .rule { border: 0; border-top: 1px solid var(--rule); margin: 0; }
.guia .pt { padding-top: 2.75rem; }

.guia ul.plain {
  list-style: disc;
  padding-left: 1.35rem;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.guia ul.plain li::marker { color: var(--ink-3); }

.guia .formula {
  font-family: var(--mono);
  font-size: 0.9rem;
  line-height: 1.85;
  background: var(--panel);
  border-left: 3px solid var(--accent);
  padding: 1.05rem 1.2rem;
  color: var(--ink);
  overflow-x: auto;
  white-space: pre;
  margin: 0;
}

.guia .days {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 0.9rem;
}

.guia .day {
  background: var(--panel);
  border: 1px solid var(--rule);
  padding: 1rem 1.1rem 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.guia .day-on {
  background: var(--accent-soft);
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}

.guia .day-when {
  font-family: var(--display);
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-3);
}
.guia .day-on .day-when { color: var(--accent); }

.guia .day-count {
  font-family: var(--display);
  font-size: 2.8rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.guia .day-note { font-size: 0.9rem; color: var(--ink-2); line-height: 1.45; }

.guia .scroller { overflow-x: auto; border: 1px solid var(--rule); }

.guia table {
  border-collapse: collapse;
  width: 100%;
  font-size: 0.94rem;
  background: var(--panel);
}

.guia th, .guia td {
  text-align: left;
  padding: 0.7rem 0.9rem;
  border-bottom: 1px solid var(--rule);
  vertical-align: top;
}

.guia th {
  font-family: var(--display);
  font-size: 0.74rem;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--ink-2);
  background: var(--panel-2);
  white-space: nowrap;
}

.guia tbody tr:last-child td { border-bottom: 0; }

.guia .chip {
  display: inline-block;
  font-family: var(--display);
  font-size: 0.78rem;
  letter-spacing: 0.05em;
  padding: 0.1rem 0.55rem 0.15rem;
  border: 1px solid;
  border-radius: 999px;
  white-space: nowrap;
}
.guia .c-amber  { color: var(--amber);  background: var(--amber-bg);  border-color: var(--amber-line); }
.guia .c-blue   { color: var(--blue);   background: var(--blue-bg);   border-color: var(--blue-line); }
.guia .c-violet { color: var(--violet); background: var(--violet-bg); border-color: var(--violet-line); }
.guia .c-green  { color: var(--green);  background: var(--green-bg);  border-color: var(--green-line); }
.guia .c-grey   { color: var(--grey);   background: var(--grey-bg);   border-color: var(--grey-line); }

.guia .blocks-yes { font-family: var(--display); color: var(--amber); letter-spacing: 0.04em; }
.guia .blocks-no  { font-family: var(--display); color: var(--ink-3); letter-spacing: 0.04em; }

.guia .flow-scroll { overflow-x: auto; padding: 0.25rem 0 0.5rem; }
.guia .flow { display: flex; align-items: center; gap: 0.55rem; min-width: max-content; }
.guia .flow-arrow { font-family: var(--mono); font-size: 0.78rem; color: var(--ink-3); white-space: nowrap; }

.guia .screen { background: var(--panel); border: 1px solid var(--rule); display: flex; flex-direction: column; }

.guia .screen-tab {
  font-family: var(--display);
  font-size: 0.68rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--ink-3);
  padding: 0.45rem 0.9rem;
  border-bottom: 1px solid var(--rule);
  background: var(--panel-2);
}

.guia .screen pre {
  font-family: var(--mono);
  font-size: 0.8rem;
  line-height: 1.75;
  padding: 0.9rem 1rem;
  overflow-x: auto;
  color: var(--ink);
  margin: 0;
}

.guia .said {
  border-left: 3px solid var(--rule-strong);
  padding: 0.15rem 0 0.15rem 1.1rem;
  color: var(--ink-2);
  font-style: italic;
}
.guia .said-warn { border-left-color: var(--amber-line); }
.guia .said-stop { border-left-color: var(--red-line); }

.guia .note {
  border: 1px solid var(--rule);
  border-left: 3px solid var(--accent);
  background: var(--panel);
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.guia .note-alert { border-left-color: var(--red-line); }
.guia .note-warn { border-left-color: var(--amber-line); }

.guia .note-title {
  font-family: var(--display);
  font-size: 0.74rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-2);
}
.guia .note p { font-size: 0.96rem; }

.guia .split { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 0.9rem; }

.guia .who {
  border: 1px solid var(--rule);
  background: var(--panel);
  padding: 1.1rem 1.2rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.guia .who-head {
  font-family: var(--display);
  font-size: 1.14rem;
  padding-bottom: 0.55rem;
  border-bottom: 1px solid var(--rule);
}

.guia .who dl { display: flex; flex-direction: column; gap: 0.6rem; margin: 0; }
.guia .who dt {
  font-family: var(--display);
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-3);
}
.guia .who dd { font-size: 0.95rem; line-height: 1.5; margin: 0; }

.guia .qa { display: flex; flex-direction: column; gap: 1.55rem; }
.guia .qa h3 { margin: 0; }
.guia .qa-item { display: flex; flex-direction: column; gap: 0.6rem; }

.guia .colophon {
  border-top: 2px solid var(--ink);
  padding-top: 1.5rem;
  font-size: 0.91rem;
  color: var(--ink-2);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.guia code {
  font-family: var(--mono);
  font-size: 0.87em;
  background: var(--panel-2);
  padding: 0.08em 0.34em;
  border-radius: 2px;
}

@media print {
  .guia .print-btn { display: none; }
  .guia { font-size: 11pt; border: 0; }
  .guia .block { grid-template-columns: 4rem minmax(0, 1fr); }
  .guia section { break-inside: avoid-page; }
}

@media (prefers-reduced-motion: reduce) {
  .guia * { transition: none !important; }
}
`;

export default function GuiaReservas() {
  return (
    <>
      <style>{CSS}</style>
      <div className="guia">
        <div className="guia-wrap">
          <header className="masthead">
            <div className="block">
              <div className="rail">
                <span className="eyebrow">
                  Guía
                  <br />
                  operativa
                </span>
              </div>
              <div className="col">
                <div>
                  <h1>Reservas de equipos</h1>
                  <p className="standfirst">
                    Cómo se comprometen los equipos de una asamblea entre Agenda Asesorías y la
                    bodega, y cómo se controla lo que sale y lo que vuelve.
                  </p>
                </div>
                <div className="masthead-meta">
                  <span>Agendas › Logística › Reservas</span>
                  <span>Para asesoras y equipo de bodega</span>
                  <button type="button" className="print-btn" onClick={() => window.print()}>
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir
                  </button>
                </div>
              </div>
            </div>
          </header>

          <nav className="block toc" aria-label="Contenido de la guía">
            <div className="rail">
              <span className="eyebrow">Contenido</span>
            </div>
            <div className="col">
              <ol className="toc-list">
                <li>
                  <a href="#guia-idea">
                    <span className="toc-num">01</span> La idea de fondo
                  </a>
                </li>
                <li>
                  <a href="#guia-quien">
                    <span className="toc-num">02</span> Quién hace qué
                  </a>
                </li>
                <li>
                  <a href="#guia-recorrido">
                    <span className="toc-num">03</span> El recorrido, paso a paso
                  </a>
                </li>
                <li>
                  <a href="#guia-estados">
                    <span className="toc-num">04</span> Los cinco estados
                  </a>
                </li>
                <li>
                  <a href="#guia-liberar">
                    <span className="toc-num">05</span> Cómo se libera el equipo
                  </a>
                </li>
                <li>
                  <a href="#guia-impide">
                    <span className="toc-num">06</span> Qué impide el sistema
                  </a>
                </li>
                <li>
                  <a href="#guia-raro">
                    <span className="toc-num">07</span> Cuando algo se sale de lo normal
                  </a>
                </li>
                <li>
                  <a href="#guia-preguntas">
                    <span className="toc-num">08</span> Preguntas frecuentes
                  </a>
                </li>
                <li>
                  <a href="#guia-pendiente">
                    <span className="toc-num">09</span> Lo que todavía no hace
                  </a>
                </li>
              </ol>
            </div>
          </nav>

          <section id="guia-idea" className="block">
            <div className="rail">
              <span className="numeral">01</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Lo único que hay que entender</span>
                <h2>No se descuenta inventario. Se reserva por fecha.</h2>
              </div>
              <p className="lede">Todo lo demás en esta guía se deduce de acá.</p>
              <p>
                Los equipos de asamblea vuelven a la bodega. Si al reservar se restara del stock,
                el inventario iría bajando hasta cero y nunca subiría, porque nadie «suma» cuando
                el equipo regresa. Así que el sistema no resta nada: cuenta.
              </p>
              <p>La disponibilidad se calcula en el momento, siempre para un día concreto:</p>
              <pre className="formula">
{`equipos disponibles de un tipo, un día
    = equipos activos de ese tipo en bodega
    − los que ya están comprometidos ESE día`}
              </pre>
              <p>
                Un ejemplo lo hace evidente. Hay <strong>30 videobeams</strong> activos en bodega
                y se reservan <strong>2</strong> para la asamblea del sábado 15 de agosto:
              </p>
              <div className="days">
                <div className="day">
                  <span className="day-when">Viernes 14</span>
                  <span className="day-count">30</span>
                  <span className="day-note">La reserva no toca este día.</span>
                </div>
                <div className="day day-on">
                  <span className="day-when">Sábado 15 · evento</span>
                  <span className="day-count">28</span>
                  <span className="day-note">Los 2 están comprometidos.</span>
                </div>
                <div className="day">
                  <span className="day-when">Domingo 16</span>
                  <span className="day-count">30</span>
                  <span className="day-note">Vuelven a estar libres solos.</span>
                </div>
              </div>
              <p>
                Nadie hizo nada el domingo. El equipo volvió a estar disponible por su cuenta,
                porque la reserva solo existe para el día que le corresponde. De ahí salen tres
                consecuencias prácticas:
              </p>
              <ul className="plain">
                <li>
                  Dos cotizaciones <strong>del mismo día</strong> compiten por el mismo equipo.
                </li>
                <li>
                  Una cotización <strong>del mes entrante</strong> no le quita nada a la de esta
                  semana.
                </li>
                <li>Reservar equipo para un evento lejano no «gasta» inventario hoy.</li>
              </ul>

              <h3>Un detalle sobre las fechas</h3>
              <p>
                La reserva se ancla a la <strong>primera convocatoria</strong>. Si hay{" "}
                <strong>segunda convocatoria</strong>, el equipo queda reservado{" "}
                <strong>desde la primera hasta la segunda, ambas inclusive</strong> —también los
                días del medio—: hasta que no pase la segunda nadie sabe en cuál de las dos se
                resuelve la asamblea, así que ese equipo no se le puede prometer a otro cliente
                en el intermedio.
              </p>
              <p>
                Si la segunda convocatoria queda a más de un mes de la primera —casi siempre por
                un año mal escrito— solo se reservan los dos días sueltos, para que un error de
                digitación no bloquee la bodega por meses.
              </p>
              <p>
                Los servicios que se venden <strong>para dos convocatorias</strong> (el 1027 y
                «Sonido básico 1ª + Sonido Completo 2ª») necesitan esa segunda fecha: si la
                cotización no la tiene, el equipo queda reservado solo para la primera y la
                tarjeta <em>Equipos requeridos</em> lo avisa en ámbar. Al registrar la segunda
                convocatoria, la reserva se extiende sola.
              </p>
              <p>
                Hoy la reserva ocupa <strong>solo el día del evento</strong>, sin margen el día
                anterior ni el siguiente. Se decidió así porque un mismo equipo se usa en
                asambleas de días consecutivos y un margen lo bloquearía de más.
              </p>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-quien" className="block pt">
            <div className="rail">
              <span className="numeral">02</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Reparto</span>
                <h2>Quién hace qué</h2>
              </div>
              <p className="lede">
                Los ítems de la cotización dicen qué tipo de equipo y cuántos; la bodega decide
                cuáles equipos físicos salen, y registra la salida y el regreso.
              </p>
              <div className="split">
                <div className="who">
                  <div className="who-head">Agenda Asesorías</div>
                  <dl>
                    <div>
                      <dt>Dónde</dt>
                      <dd>
                        Detalles de Cotización → pestaña{" "}
                        <strong>Items Cotización</strong>
                      </dd>
                    </div>
                    <div>
                      <dt>Quién</dt>
                      <dd>La asesora comercial</dd>
                    </div>
                    <div>
                      <dt>Decide</dt>
                      <dd>Qué servicios lleva la cotización</dd>
                    </div>
                    <div>
                      <dt>Ve</dt>
                      <dd>
                        En la pestaña Detalles, el equipo que salió de esos ítems y su
                        disponibilidad
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="who">
                  <div className="who-head">Agendas › Logística</div>
                  <dl>
                    <div>
                      <dt>Dónde</dt>
                      <dd>
                        Submódulo <strong>Reservas</strong>
                      </dd>
                    </div>
                    <div>
                      <dt>Quién</dt>
                      <dd>El equipo de bodega</dd>
                    </div>
                    <div>
                      <dt>Decide</dt>
                      <dd>Cuáles equipos físicos, y cuándo salen y vuelven</dd>
                    </div>
                    <div>
                      <dt>Ve</dt>
                      <dd>Todo lo comprometido de un día, y lo que está fuera</dd>
                    </div>
                  </dl>
                </div>
              </div>
              <p>
                La separación es intencional en dos niveles. La asesora no aparta equipos:{" "}
                <strong>cotiza servicios</strong>, y el equipo se deduce de lo que ya vendió, así
                que no hay una segunda lista que mantener ni forma de que quede desalineada de lo
                que se le cobró al cliente. La tarjeta <em>Equipos requeridos</em> de la pestaña
                Detalles es solo de lectura.
              </p>
              <p>
                Y la bodega no recibe «Videobeam 07 apartado con tres semanas»: recibe «dos
                videobeams para el 15 de agosto» y decide cuáles el día que importa.
              </p>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-recorrido" className="block pt" style={{ paddingBottom: "1.5rem" }}>
            <div className="rail">
              <span className="numeral">03</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">De principio a fin</span>
                <h2>El recorrido, paso a paso</h2>
              </div>
              <div className="note">
                <span className="note-title">Caso de ejemplo</span>
                <p>
                  Cotización <strong>4821</strong>, asamblea del{" "}
                  <strong>sábado 15 de agosto de 2026</strong>. Necesita{" "}
                  <strong>2 videobeams</strong> y <strong>1 canasta de sonido</strong>. Lo
                  seguimos hasta que el equipo vuelve a la bodega.
                </p>
              </div>
            </div>
          </section>

          <section className="block" style={{ paddingBottom: "2.5rem" }}>
            <div className="rail">
              <span className="numeral">1</span>
              <span className="numeral-label">Paso</span>
            </div>
            <div className="col">
              <h3>Los ítems de la cotización piden el equipo</h3>
              <p>
                <strong>No hay nada que hacer.</strong> La asesora arma la cotización como
                siempre, en la pestaña <strong>Items Cotización</strong>. El equipo sale de ahí:
                diez servicios del catálogo mueven inventario, y cada uno trae asociado lo que se
                descuenta de bodega.
              </p>
              <div className="scroller">
                <table>
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Servicio de la cotización</th>
                      <th>Equipo que sale, por unidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>557</strong>
                      </td>
                      <td>Sonido, proyección y grabación de audio · Sonido Completo</td>
                      <td>
                        1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1
                        videobeam con cables + 1 tula con cables
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>1167</strong>
                      </td>
                      <td>Sonido Completo por 3 horas</td>
                      <td>
                        1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1
                        videobeam con cables + 1 tula con cables
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>1027</strong>
                      </td>
                      <td>Sonido completo para 1ª + 2ª convocatoria</td>
                      <td>
                        1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1
                        videobeam con cables + 1 tula con cables, del día de la primera al de la
                        segunda
                      </td>
                    </tr>
                    <tr>
                      <td>—</td>
                      <td>Sonido básico 1ª convocatoria + Sonido Completo 2ª</td>
                      <td>
                        1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1
                        videobeam con cables + 1 tula con cables, del día de la primera al de la
                        segunda
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>587</strong>
                      </td>
                      <td>Alquiler de Pantalla</td>
                      <td>
                        1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1
                        videobeam con cables + 1 tula con cables
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>583</strong>
                      </td>
                      <td>Alquiler de Video Beam</td>
                      <td>
                        1 canasta de sonido + 1 pantalla con trípode + 1 bafle con trípode + 1
                        videobeam con cables + 1 tula con cables
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>591</strong>
                      </td>
                      <td>Conexión doble Video Beam</td>
                      <td>1 proyección doble</td>
                    </tr>
                    <tr>
                      <td>
                        <strong>573</strong>
                      </td>
                      <td>Alquiler de Bafle con Micrófono</td>
                      <td>1 bafle con trípode</td>
                    </tr>
                    <tr>
                      <td>
                        <strong>579</strong>
                      </td>
                      <td>Alquiler Video Beam con pantalla sin operario</td>
                      <td>1 pantalla con trípode + 1 videobeam con cables</td>
                    </tr>
                    <tr>
                      <td>
                        <strong>827</strong>
                      </td>
                      <td>Servicio de grabación de audio</td>
                      <td>1 solo grabación</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Cualquier otro ítem (actas, registro, operarios, horas extra, transporte…) no toca
                bodega. Tres reglas del cálculo:
              </p>
              <ul className="plain">
                <li>
                  <strong>Manda el producto, no el nombre.</strong> El ítem guarda a qué producto
                  del catálogo corresponde, y ese dato es el mismo para todas las formas de
                  escribirlo: «557-PH…», «557-CIA…», «557-R…» o incluso con un typo caen en el
                  mismo servicio. El número y el prefijo son texto para leer, no para identificar.
                </li>
                <li>
                  <strong>Multiplica por la cantidad del ítem.</strong> 2 × «Alquiler Video Beam
                  con pantalla» son 2 pantallas y 2 videobeams.
                </li>
                <li>
                  <strong>Suma entre ítems.</strong> El paquete completo más un videobeam con
                  pantalla dan 2 pantallas y 2 videobeams.
                </li>
              </ul>
              <p>
                En la pestaña <strong>Detalles</strong>, la tarjeta <em>Equipos requeridos</em>{" "}
                muestra el resultado —solo lectura— y explica de dónde salió cada cosa:
              </p>
              <div className="screen">
                <span className="screen-tab">En pantalla · equipos de la cotización</span>
                <pre>
{`1 × Videobeam con cables      [Tentativa]   Logística asigna los equipos   28 libre(s) de 30
1 × Canasta sonido completo   [Tentativa]   Logística asigna los equipos    3 libre(s) de 5

De dónde sale
1 × PH Sonido, proyección y grabación de audio → 1 Canasta sonido completo,
1 Pantalla con trípode, 1 Bafle con trípode, 1 Videobeam con cables, 1 Tula con cables`}
                </pre>
              </div>
              <p>
                <span className="chip c-amber">Tentativa</span> significa que{" "}
                <strong>todavía no bloquea el equipo</strong>. Es a propósito: si cada cotización
                en espera congelara inventario, habría equipos apartados para negocios que quizá
                nunca se cierran. Se ve, se cuenta aparte, pero no le quita disponibilidad a
                nadie.
              </p>
              <p>
                Si se cambia un ítem —se agrega, se quita, se cambia la cantidad— las reservas se
                recalculan solas en el momento de guardarlo, esté la cotización en espera o
                aprobada. Es una sincronización, no un «agregar»: correrla dos veces no duplica
                nada.
              </p>
              <h4>Cuándo no se reserva nada</h4>
              <p>
                En tres casos la tarjeta calcula y muestra el equipo, pero no aparta nada en
                bodega:
              </p>
              <ul className="plain">
                <li>
                  <strong>La cotización no tiene fecha de primera convocatoria válida.</strong> Una
                  reserva sin fecha no significa nada, porque la disponibilidad siempre es de un
                  día. Al registrar la fecha se reserva solo.
                </li>
                <li>
                  <strong>La cotización está No aprobada.</strong> Un negocio rechazado no aparta
                  equipo.
                </li>
                <li>
                  <strong>El evento ya pasó.</strong> Abrir una cotización vieja para consultarla
                  no debe crear reservas de algo que ya ocurrió.
                </li>
              </ul>
            </div>
          </section>

          <section className="block" style={{ paddingBottom: "2.5rem" }}>
            <div className="rail">
              <span className="numeral">2</span>
              <span className="numeral-label">Paso</span>
            </div>
            <div className="col">
              <h3>Se aprueba la cotización</h3>
              <p>
                Al oprimir <em>Aprobar</em> en <strong>Estado de la Cotización</strong>, las
                reservas pasan de <span className="chip c-amber">Tentativa</span> a{" "}
                <span className="chip c-blue">Confirmada</span> por su cuenta. No hay que volver a
                la tarjeta de equipos.
              </p>
              <p>
                Desde ese momento <strong>sí bloquean</strong>: los 30 videobeams de la bodega
                pasan a 28 disponibles para el 15 de agosto, para cualquier otra cotización.
              </p>
              <div className="scroller">
                <table>
                  <thead>
                    <tr>
                      <th>Si la cotización pasa a…</th>
                      <th>Sus reservas…</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>Aprobada</strong>
                      </td>
                      <td>
                        Tentativas → <span className="chip c-blue">Confirmada</span> · empiezan a
                        bloquear
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>En Espera</strong>
                      </td>
                      <td>
                        Confirmadas → <span className="chip c-amber">Tentativa</span> · dejan de
                        bloquear
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>No Aprobada</strong>
                      </td>
                      <td>
                        Tentativas y confirmadas →{" "}
                        <span className="chip c-grey">Cancelada</span> · el equipo queda libre
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Dos cosas que el sistema <strong>no</strong> hace, y conviene saber por qué:
              </p>
              <ul className="plain">
                <li>
                  <strong>No toca reservas ya entregadas o devueltas.</strong> Si el equipo salió
                  físicamente de la bodega, ningún cambio comercial puede borrar ese hecho.
                </li>
                <li>
                  <strong>No falla nunca por falta de inventario.</strong> Aprobar una cotización
                  es una decisión comercial y no se puede trancar porque la bodega esté ajustada.
                  Si queda comprometido más equipo del que existe, la aprobación pasa igual y el
                  problema se muestra en rojo en la pestaña Reservas.
                </li>
              </ul>
              <p>
                Aprobar también <strong>rehace el cálculo desde los ítems</strong>, así que el
                equipo queda apartado aunque nadie haya abierto la pestaña Detalles de esa
                cotización.
              </p>
              <h4>Si la cotización ya estaba aprobada</h4>
              <p>
                Un ítem que se agregue después nace confirmado y bloquea de inmediato. Si no hay
                equipo libre ese día, la reserva se crea igual y el sobrecupo se avisa:
              </p>
              <p className="said said-warn">
                Sobrecupo de 1 en «Videobeam con cables» para la fecha del evento: hay más equipo
                comprometido que unidades en bodega.
              </p>
              <p>
                Es deliberado: los ítems de una cotización son un hecho comercial y el sistema no
                puede negarse a reflejarlos. Lo que sí hace es no dejar que pase desapercibido.
              </p>
            </div>
          </section>

          <section className="block" style={{ paddingBottom: "2.5rem" }}>
            <div className="rail">
              <span className="numeral">3</span>
              <span className="numeral-label">Paso</span>
            </div>
            <div className="col">
              <h3>La bodega elige los equipos físicos</h3>
              <p>
                En <strong>Agendas › Logística › Reservas</strong> se elige el día (arranca en hoy;
                el botón <em>Hoy</em> vuelve ahí). Arriba, cuatro cifras del día: eventos con
                equipo, equipos comprometidos, tentativos sin aprobar, y sin equipos asignados.
                Las cuatro <strong>se pueden hacer clic</strong>: al pulsar una, la lista de abajo
                queda con exactamente las reservas que suman ese número, y las tarjetas se abren.
                Volver a pulsarla —o el botón <em>Filtro: …</em> que aparece sobre la lista—
                quita el filtro. Es el atajo del día: <em>Sin equipos asignados</em> lleva
                directo a lo que falta despachar.
              </p>
              <p>
                Abajo, una tarjeta por cotización. Arrancan <strong>cerradas</strong>: el
                encabezado resume el evento completo y el botón <em>Expandir todo</em> abre todas
                de una vez.
              </p>
              <div className="note">
                <span className="note-title">¿No aparece una cotización?</span>
                <p>
                  El buscador de arriba a la derecha busca <strong>en todas las fechas</strong>: por
                  número de cotización («115273», «COT-115273»), por cliente o por equipo («Epson
                  07»). Filtra las tarjetas del día y, debajo, muestra en <em>En otras fechas</em>{" "}
                  las cotizaciones de otros días, cada una con <em>Ver día</em> para ir a
                  trabajarla. Si no sale en ninguna parte, esa cotización no tiene reservas: sus
                  ítems no piden equipo, no tiene fecha de primera convocatoria o está No aprobada.
                </p>
              </div>
              <div className="note">
                <span className="note-title">¿Y si lo que se quiere ver es el mes?</span>
                <p>
                  La pestaña <strong>Calendario</strong> muestra el mes, la semana o la lista, con
                  una ficha por cotización en cada día. Sirve para lo que un día suelto no deja
                  ver: en qué fechas se acumula el equipo y, sobre todo, qué días quedaron en{" "}
                  <strong>sobrecupo</strong> —esos aparecen en rojo—. Un clic en cualquier día lo
                  abre aquí, en <em>Reservas del día</em>, listo para trabajarlo.
                </p>
              </div>
              <div className="screen">
                <span className="screen-tab">En pantalla · tarjeta cerrada</span>
                <pre>
{`▸ Cotización 4821                                  Registrar salida (1)
  Conjunto residencial (nombre del cliente)
  3 equipos · 2 líneas   [1 por salir]   [1 sin equipos asignados]`}
                </pre>
              </div>
              <p>Al abrirla aparecen las líneas, una por tipo de equipo:</p>
              <div className="screen">
                <span className="screen-tab">En pantalla · tarjeta abierta</span>
                <pre>
{`▾ Cotización 4821                                  Registrar salida (1)
  Conjunto residencial (nombre del cliente)

  2 × Videobeam con cables      [Confirmada]   Sin equipos asignados
                                ⚠ Faltan 2 por asignar · no sale hasta completarla
                                               Asignar equipos · ✕

  1 × Canasta sonido completo   [Confirmada]   03 Canasta sonido completo
                                               Cambiar equipos · ✕`}
                </pre>
              </div>
              <p>
                <em>Asignar equipos</em> abre la lista de unidades:
              </p>
              <ul className="plain">
                <li>
                  Solo aparecen unidades <strong>activas</strong> del tipo pedido que{" "}
                  <strong>no estén tomadas por otro evento ese día</strong>.
                </li>
                <li>
                  Un contador lleva la cuenta («Seleccionadas 1 de 2») y avisa en ámbar si falta
                  alguna.
                </li>
                <li>No deja marcar más de las pedidas.</li>
                <li>Cada unidad muestra su nombre y su RFID, para identificarla físicamente.</li>
              </ul>
              <p>Al guardar, la reserva queda con los equipos concretos:</p>
              <div className="screen">
                <span className="screen-tab">En pantalla · reserva asignada</span>
                <pre>
{`2 × Videobeam con cables      [Confirmada]   07 Epson X49, 12 Epson X49`}
                </pre>
              </div>
              <p>
                Ese nombre viaja de vuelta a la cotización: la asesora ve exactamente qué equipos
                le asignaron, sin preguntar.
              </p>
              <div className="note note-warn">
                <span className="note-title">Ojo</span>
                <p>
                  <em>Asignar equipos</em> está deshabilitado mientras la reserva sea tentativa,
                  con el mensaje «La cotización debe estar aprobada». Apartar un equipo puntual
                  para una cotización que todavía no se cerró sería justamente lo que las
                  tentativas evitan.
                </p>
              </div>
            </div>
          </section>

          <section className="block" style={{ paddingBottom: "2.5rem" }}>
            <div className="rail">
              <span className="numeral">4</span>
              <span className="numeral-label">Paso</span>
            </div>
            <div className="col">
              <h3>El equipo sale de bodega</h3>
              <p>
                La salida se registra <strong>por cotización, no por línea</strong>: el botón{" "}
                <em>Registrar salida (1)</em> del encabezado pasa a{" "}
                <span className="chip c-violet">Entregada</span> las líneas confirmadas de ese
                evento y guarda quién y cuándo. Es deliberado: el camión se carga junto, así que
                pedir un clic por tipo de equipo era puro trámite.
              </p>
              <div className="note note-warn">
                <span className="note-title">La regla</span>
                <p>
                  Solo sale lo que <strong>ya tiene equipos asignados</strong>, y el número entre
                  paréntesis es exactamente eso: los equipos con unidad puesta. Una línea a la que
                  le falta asignar se queda en <span className="chip c-blue">Confirmada</span>, en
                  bodega, con el aviso «Faltan 2 por asignar · no sale hasta completarla».
                  Registrar su salida sería anotar que salió algo que nadie sabe qué es.
                </p>
              </div>
              <p>
                Así que una cotización mixta sale en dos tiempos, sin que nada se pierda: primero
                lo asignado, y el aviso recuerda lo que quedó:
              </p>
              <p className="said">
                Salida registrada · 2 reservas de la cotización 4821. Quedan en bodega 1 línea(s)
                sin equipos asignados: 0/2 × Videobeam con cables.
              </p>
              <p>
                Si ninguna línea tiene equipo asignado, el botón queda deshabilitado y lo dice al
                pasar el mouse. El camino es <em>Asignar equipos</em> primero —el atajo es la cifra{" "}
                <em>Sin equipos asignados</em> del resumen, que filtra justo esas líneas.
              </p>
              <p>
                Si una línea falla al guardar (por ejemplo, alguien la cambió desde la cotización
                mientras tanto), las demás sí salen y el aviso dice cuál quedó pendiente:
                «Salieron 2 de 3: revisa el resto».
              </p>
              <p>
                La reserva entra entonces al panel <strong>Fuera de bodega</strong>, al final de
                la pantalla, agrupado por cotización igual que las reservas del día y en violeta
                para que no se confunda con ellas:
              </p>
              <div className="screen">
                <span className="screen-tab">En pantalla · fuera de bodega</span>
                <pre>
{`Fuera de bodega · 5 equipos en 2 cotizaciones      1 con el evento ya pasado

▾ Cotización 115075                                    ⚠ El evento ya pasó
  Urbanización Saint Michel
  [5 equipos fuera]  4 líneas  · 26 de agosto de 2026

    2 × Bafle con trípode        21 Maxlin 15 PMXK, 19 Maxlin 15 PMXK
                                          Registrar devolución   ↺
    1 × Canasta sonido completo  16 Canasta Behringer
                                          Registrar devolución   ↺

▸ Cotización 115180                                    (cerrada)
  Conjunto Los Cerros
  [1 equipo fuera]  1 línea  · 3 de septiembre de 2026`}
                </pre>
              </div>
              <p>
                Este panel es el control central de «qué no ha vuelto». No depende del día
                seleccionado: mientras algo siga ahí, alguien lo tiene. Las tarjetas se colapsan,
                y las que tienen el <strong>evento ya pasado</strong> arrancan abiertas y en rojo
                —son las que hay que perseguir—; el resto arranca cerrado. El orden es el mismo:
                primero lo atrasado, y dentro de eso el evento más viejo.
              </p>
              <p>
                Si la salida se marcó por error, el botón <strong>↺</strong> de cada línea la
                deshace y la reserva vuelve a <span className="chip c-blue">Confirmada</span>.
              </p>
            </div>
          </section>

          <section className="block" style={{ paddingBottom: "3.25rem" }}>
            <div className="rail">
              <span className="numeral">5</span>
              <span className="numeral-label">Paso</span>
            </div>
            <div className="col">
              <h3>El equipo vuelve</h3>
              <p>
                <em>Registrar devolución</em> deja la reserva en{" "}
                <span className="chip c-green">Devuelta</span> y la saca del panel{" "}
                <em>Fuera de bodega</em>. En la cotización, la asesora ve «Devuelto a bodega». Ahí
                se cierra el ciclo: la reserva queda como historial, no se borra.
              </p>
              <p>
                A diferencia de la salida, la devolución es <strong>una por una</strong>. No es un
                olvido: el equipo vuelve por partes y cada línea se revisa al recibirla, así que
                marcar todo devuelto de un golpe sería firmar por equipo que quizá no llegó.
              </p>
              <h4>¿Y si nadie registra la devolución?</h4>
              <p>
                La reserva se queda en <em>Fuera de bodega</em> y, en cuanto pasa el día del
                evento, aparece con el distintivo rojo «con el evento ya pasado». Es la señal de
                que hay que perseguir ese equipo.
              </p>
              <p>
                Vale aclarar qué <strong>no</strong> pasa: el equipo no queda bloqueado para
                siempre. Pasado el día del evento deja de restar disponibilidad, aunque
                físicamente no esté en la bodega. Fue una decisión, y está explicada en{" "}
                <a href="#guia-faq-no-devuelto">las preguntas frecuentes</a>.
              </p>
            </div>
          </section>

          <section className="block" style={{ paddingBottom: "3.25rem" }}>
            <div className="rail">
              <span className="numeral">6</span>
              <span className="numeral-label">Paso</span>
            </div>
            <div className="col">
              <h3>Todo queda registrado</h3>
              <p>
                La pestaña <strong>Historial</strong> es la bitácora del equipo: cada movimiento
                deja una entrada con <strong>qué pasó, cuándo, quién lo hizo y de dónde vino el
                cambio</strong>. No hay que activar nada ni acordarse de anotar: se registra solo.
              </p>
              <ul className="plain">
                <li>Creación de la reserva (y si la derivaron los ítems o la hizo una persona).</li>
                <li>
                  Cambios de estado: confirmada, salida de bodega, devolución, cancelación, y
                  también el «deshacer salida».
                </li>
                <li>
                  Asignación y liberación de equipos, con el nombre de cada unidad que{" "}
                  <strong>entró</strong> y <strong>salió</strong>.
                </li>
                <li>Cambios de cantidad, movimientos de fecha del evento, notas y eliminaciones.</li>
              </ul>
              <div className="screen">
                <span className="screen-tab">En pantalla · historial</span>
                <pre>
{`martes, 26 de agosto de 2026 · 3 movimientos

🚚 Salida de bodega   09:14   2 × Videobeam con cables
   Salió de bodega 2 × "Videobeam con cables" con 2 equipo(s): 07 Epson X49, 12 Epson X49.
   Cot. 115075 · Urbanización Saint Michel    andrea@… · Bodega

📦 Equipos asignados  09:02   2 × Videobeam con cables
   Se asignó 07 Epson X49, 12 Epson X49. Quedan 2 de 2 equipo(s) asignados.
   Cot. 115075 · Urbanización Saint Michel    andrea@… · Bodega
   + 07 Epson X49, 12 Epson X49`}
                </pre>
              </div>
              <p>
                Arriba se filtra por rango de fechas y se busca libremente: sirve el número de
                cotización, el nombre del cliente, el de un equipo («Epson 07») o el correo de
                quien lo movió. Los chips de abajo apagan y prenden tipos de movimiento. Y el botón
                del <strong>reloj</strong> en cada tarjeta de cotización —tanto en las reservas del
                día como en <em>Fuera de bodega</em>— entra al historial ya filtrado por ella.
              </p>
              <div className="note">
                <span className="note-title">Es de solo lectura</span>
                <p>
                  Nadie edita ni borra el historial, ni desde la app. Cada entrada la escribe la
                  misma operación que movió la reserva, en la misma escritura: si el movimiento
                  quedó, su registro quedó. Si una reserva se elimina, su historial se queda —es
                  justamente el rastro de que existió.
                </p>
              </div>
              <div className="note note-warn">
                <span className="note-title">Lo anterior a la bitácora</span>
                <p>
                  El historial empieza el día que se activó. De las reservas que ya existían se
                  reconstruyó lo que se podía fechar sin inventar —cuándo se crearon, cuándo
                  salieron y cuándo volvieron— y aparece marcado como{" "}
                  <em>Reconstruido</em>. Lo que no quedó: en qué momento exacto se asignó cada
                  equipo de antes, porque la reserva guardaba el resultado y no la fecha del cambio.
                </p>
              </div>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-estados" className="block pt">
            <div className="rail">
              <span className="numeral">04</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Referencia</span>
                <h2>Los cinco estados</h2>
              </div>
              <p className="lede">
                Solo <strong>Confirmada</strong> y <strong>Entregada</strong> restan
                disponibilidad. Los otros tres no le quitan equipo a nadie.
              </p>
              <div className="flow-scroll">
                <div className="flow">
                  <span className="chip c-amber">Tentativa</span>
                  <span className="flow-arrow">──aprobar──▶</span>
                  <span className="chip c-blue">Confirmada</span>
                  <span className="flow-arrow">──salida──▶</span>
                  <span className="chip c-violet">Entregada</span>
                  <span className="flow-arrow">──devolución──▶</span>
                  <span className="chip c-green">Devuelta</span>
                </div>
              </div>
              <div className="flow-scroll">
                <div className="flow">
                  <span className="chip c-amber">Tentativa</span>
                  <span className="flow-arrow">y</span>
                  <span className="chip c-blue">Confirmada</span>
                  <span className="flow-arrow">──no aprobar o cancelar──▶</span>
                  <span className="chip c-grey">Cancelada</span>
                </div>
              </div>
              <div className="scroller">
                <table>
                  <thead>
                    <tr>
                      <th>Estado</th>
                      <th>¿Ocupa equipo?</th>
                      <th>Significa</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <span className="chip c-amber">Tentativa</span>
                      </td>
                      <td>
                        <span className="blocks-no">No</span>
                      </td>
                      <td>La cotización está en espera. Se ve, no congela nada</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="chip c-blue">Confirmada</span>
                      </td>
                      <td>
                        <span className="blocks-yes">Sí</span>
                      </td>
                      <td>Cotización aprobada: el equipo queda bloqueado ese día</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="chip c-violet">Entregada</span>
                      </td>
                      <td>
                        <span className="blocks-yes">Sí</span>
                      </td>
                      <td>El equipo salió físicamente de la bodega</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="chip c-green">Devuelta</span>
                      </td>
                      <td>
                        <span className="blocks-no">No</span>
                      </td>
                      <td>Volvió a la bodega. Ciclo cerrado</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="chip c-grey">Cancelada</span>
                      </td>
                      <td>
                        <span className="blocks-no">No</span>
                      </td>
                      <td>La reserva murió</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>Los estados también protegen el registro físico:</p>
              <ul className="plain">
                <li>
                  Una reserva <strong>entregada</strong> no se puede cancelar. El equipo está
                  afuera; el único cierre honesto es devolverlo, o deshacer la salida si se marcó
                  por error.
                </li>
                <li>
                  Una reserva <strong>devuelta</strong> es final.
                </li>
                <li>
                  Solo se pueden <strong>borrar</strong> reservas tentativas o canceladas. Una
                  confirmada o entregada es historial de bodega: se cancela, no se borra.
                </li>
              </ul>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-liberar" className="block pt">
            <div className="rail">
              <span className="numeral">05</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Ciclo de vida</span>
                <h2>Cómo se libera el equipo</h2>
              </div>
              <p className="lede">Tres caminos. Dos son automáticos.</p>
              <h3>Por fecha — automático, y es el principal</h3>
              <p>
                Pasado el día del evento, la reserva deja de contar. No hay que hacer nada. Es
                consecuencia directa de que la disponibilidad se calcula por día.
              </p>
              <h3>Por estado de la cotización — automático</h3>
              <p>
                Pasar la cotización a <strong>No Aprobada</strong> cancela sus reservas y libera
                el equipo. Devolverla a <strong>En Espera</strong> las vuelve tentativas, que
                tampoco bloquean.
              </p>
              <h3>A mano, cuando importa el mismo día</h3>
              <ul className="plain">
                <li>
                  <strong>Cancelar</strong> (botón <strong>✕</strong>) libera el equipo de una
                  reserva tentativa o confirmada, en cualquier momento.
                </li>
                <li>
                  <strong>Registrar devolución</strong> libera el cupo{" "}
                  <strong>del mismo día</strong>. Sirve cuando hay dos asambleas el mismo sábado:
                  si el equipo de la mañana vuelve, queda disponible para la de la tarde. Para los
                  días siguientes no hace falta, ya estaban libres.
                </li>
              </ul>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-impide" className="block pt">
            <div className="rail">
              <span className="numeral">06</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Reglas</span>
                <h2>Qué impide el sistema</h2>
              </div>
              <p className="lede">
                Estas reglas las hace cumplir el servidor, no la pantalla. No se pueden esquivar
                recargando ni desde otra sesión.
              </p>
              <div className="scroller">
                <table>
                  <thead>
                    <tr>
                      <th>No se puede</th>
                      <th>Por qué</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Reservar sin fecha de primera convocatoria</td>
                      <td>Sin día, la disponibilidad no significa nada</td>
                    </tr>
                    <tr>
                      <td>Confirmar más equipo del que hay libre ese día</td>
                      <td>Es la regla central del inventario</td>
                    </tr>
                    <tr>
                      <td>Asignar equipos a una reserva tentativa</td>
                      <td>La cotización debe estar aprobada primero</td>
                    </tr>
                    <tr>
                      <td>Asignar una unidad ya tomada por otro evento ese día</td>
                      <td>Un equipo no puede estar en dos asambleas a la vez</td>
                    </tr>
                    <tr>
                      <td>Asignar más unidades de las pedidas, o de otro tipo</td>
                      <td>La reserva pide 2 videobeams, no 3 ni una pantalla</td>
                    </tr>
                    <tr>
                      <td>Bajar la cantidad por debajo de lo ya asignado</td>
                      <td>Primero se quitan asignaciones</td>
                    </tr>
                    <tr>
                      <td>Mandar más tulas de las que piden los ítems</td>
                      <td>Lo adicional va en la fila de la tula, como extensiones o cables</td>
                    </tr>
                    <tr>
                      <td>Cancelar una reserva ya entregada</td>
                      <td>El equipo está afuera</td>
                    </tr>
                    <tr>
                      <td>Borrar una reserva confirmada, entregada o devuelta</td>
                      <td>Es historial de bodega</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Y dos cosas que el sistema <strong>nunca</strong> bloquea, a propósito:
              </p>
              <ul className="plain">
                <li>
                  <strong>Aprobar una cotización.</strong> Es una decisión comercial; el
                  inventario no la detiene.
                </li>
                <li>
                  <strong>Registrar una salida o una devolución.</strong> El equipo se está
                  moviendo de verdad; el sistema tiene que poder anotarlo aunque ese día haya
                  quedado en sobrecupo.
                </li>
              </ul>
              <h3>Dos personas reservando el último equipo</h3>
              <p>
                Si dos asesoras confirman al mismo tiempo el último videobeam,{" "}
                <strong>una gana y la otra recibe el error</strong>. La validación no corre en la
                pantalla sino dentro de una transacción en la base de datos, así que no hay
                ventana para que las dos pasen.
              </p>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-raro" className="block pt">
            <div className="rail">
              <span className="numeral">07</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Excepciones</span>
                <h2>Cuando algo se sale de lo normal</h2>
              </div>

              <h3>Sobrecupo: se prometió más de lo que hay</h3>
              <p>
                Como aprobar una cotización no valida inventario, puede quedar comprometido más
                equipo del que existe. La pestaña Reservas lo muestra arriba, en rojo:
              </p>
              <div className="note note-alert">
                <span className="note-title">Sobrecupo este día</span>
                <p>
                  Hay más equipo comprometido del que existe en bodega. Videobeam con cables: 31
                  comprometido(s) y solo 30 en bodega — faltan 1.
                </p>
              </div>
              <p>
                Es un aviso para resolver, no un bloqueo: las salidas de ese día se pueden
                registrar igual. Las opciones son las de siempre —alquilar, mover una asamblea, o
                hablar con la asesora para ajustar la cotización.
              </p>
              <p>
                Para <strong>encontrarlo antes de que llegue el día</strong>, el{" "}
                <strong>Calendario</strong> pinta en rojo cada fecha en sobrecupo y cuenta cuántas
                hay en el mes. Es la forma de verlo con tiempo: en la vista de un solo día solo se
                descubre cuando ya se está encima.
              </p>
              <p>
                Se eligió mostrarlo en vez de prevenirlo porque la alternativa era peor: que el
                sistema decidiera en silencio cuál cotización se queda sin equipo.
              </p>
              <h4>El mismo aviso, desde la cotización</h4>
              <p>
                En la tarjeta <em>Equipos requeridos</em> el faltante se ve por línea y en un aviso
                arriba, con dos tonos según qué tan real sea el problema:
              </p>
              <div className="scroller">
                <table>
                  <thead>
                    <tr>
                      <th>Estado de la cotización</th>
                      <th>Cómo se ve</th>
                      <th>Qué significa</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>En Espera</strong>
                      </td>
                      <td>Ámbar · «Faltarían 2 al aprobar»</td>
                      <td>
                        Todavía no bloquea nada, pero si se aprueba así queda en sobrecupo. Es el
                        momento barato para arreglarlo
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Aprobada</strong>
                      </td>
                      <td>Rojo · «Faltan 2»</td>
                      <td>El equipo ya está prometido y no alcanza. Hay que resolverlo</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Al oprimir <em>Aprobar</em> el mismo aviso sale de una vez, sin tener que mirar la
                tarjeta: es el momento en que el equipo pasa de «quizá» a «prometido».
              </p>

              <h3>La asamblea se movió de fecha</h3>
              <p>
                Se cambia la primera convocatoria y las reservas <strong>se mueven solas</strong> a
                la fecha nueva: liberan el día viejo y ocupan el nuevo. No hay nada que oprimir.
              </p>
              <p>
                La excepción es el equipo que ya salió de bodega (
                <span className="chip c-violet">Entregada</span> o{" "}
                <span className="chip c-green">Devuelta</span>): eso no se mueve, porque es un
                hecho físico. En ese caso la tarjeta de la cotización avisa y lo resuelve la
                bodega:
              </p>
              <p className="said said-warn">
                Hay 1 reserva apuntando al 15 de agosto de 2026 y el evento quedó para el 22 de
                agosto de 2026. Si ya salió de bodega, Logística debe resolverlo en Inventario y
                Bodega.
              </p>
              <p>
                Si en la fecha nueva no hay equipo libre, el movimiento se hace igual y queda
                sobrecupo avisado: la fecha de una asamblea no la decide la bodega.
              </p>

              <h3>Se canceló la cotización por fuera</h3>
              <p>
                Si una cotización se anula directamente en la base de datos, sin pasar por el
                cambio de estado, sus reservas quedan sueltas ocupando ese día. Se limpian
                cancelándolas a mano desde la pestaña Reservas.
              </p>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-preguntas" className="block pt">
            <div className="rail">
              <span className="numeral">08</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Dudas</span>
                <h2>Preguntas frecuentes</h2>
              </div>
              <div className="qa">
                <div className="qa-item">
                  <h3>¿Por qué el número de disponibles no baja al agregar el ítem?</h3>
                  <p>
                    Porque la reserva nace tentativa, y las tentativas no bloquean. Baja al aprobar
                    la cotización.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>Agregué un ítem de equipo y la tarjeta no lo muestra</h3>
                  <p>
                    Solo diez servicios mueven inventario (la tabla del paso 1). Si el ítem es uno
                    de ellos pero no aparece, lo más probable es que se haya escogido otro producto
                    del catálogo: renombrar el ítem no cambia a qué producto apunta. Se revisa
                    cambiando el producto en la pestaña Items.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>¿Por qué no puedo asignar los equipos físicos?</h3>
                  <p>La reserva está tentativa. Hay que aprobar la cotización primero.</p>
                </div>
                <div className="qa-item">
                  <h3>¿Cómo mando extensiones o cables con la tula?</h3>
                  <p>
                    Aquí mismo, en <em>Reservas del día</em>: al abrir la cotización, la fila de la
                    tula trae <em>+ Extensiones</em> y <em>+ Cables</em>. La cantidad se escoge con{" "}
                    <em>− / +</em> y se guarda con <em>Guardar</em>; puede ir una de las dos o ambas.
                    La tula sale con lo que piden los ítems: ya no se mandan tulas de más. Las
                    extensiones y los cables no están inventariados —no restan disponibilidad—,
                    solo se anota cuánto va. En <strong>Rutas</strong> el conductor lo ve en la
                    misma línea de la tula, y cada cambio queda en <em>Historial</em>, con el chip{" "}
                    <em>Extensiones y cables</em>.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>¿Dónde se registran los fichos?</h3>
                  <p>
                    En la misma tarjeta de la cotización, en la fila <em>Fichos</em>, con{" "}
                    <em>+ Agregar fichos</em>. No están inventariados —no restan disponibilidad—,
                    solo se guarda cuántos se mandan. Se ven en el resumen de la tarjeta y en
                    Rutas, y cada cambio queda en <em>Historial</em>, con el chip <em>Fichos</em>.
                  </p>
                </div>
                <div className="qa-item" id="guia-faq-no-devuelto">
                  <h3>El equipo que no se devolvió, ¿sigue bloqueando?</h3>
                  <p>
                    <strong>No.</strong> Pasado el día del evento deja de restar disponibilidad,
                    aunque físicamente no esté en la bodega. Aparece en <em>Fuera de bodega</em>{" "}
                    con distintivo rojo, pero el cupo se libera.
                  </p>
                  <p>
                    Fue deliberado. Si un olvido en marcar la devolución empezara a comerse cupo
                    real, se acumularían equipos «fantasma» bloqueando agendas legítimas, y nadie
                    sabría por qué la bodega dice que no hay videobeams cuando están todos en el
                    estante. Se prefirió que la discrepancia sea <strong>visible</strong> antes
                    que <strong>silenciosa</strong>.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>¿Los datos se actualizan solos?</h3>
                  <p>
                    La pestaña Reservas se refresca cada 30 segundos —solo si está visible— y
                    también inmediatamente después de cada acción. El botón <em>Refrescar</em>,
                    junto al buscador, fuerza la actualización; encima dice a qué hora fue la
                    última.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>¿Las canceladas desaparecen?</h3>
                  <p>
                    De la pestaña de la bodega sí: no tiene sentido ver ruido en el tablero del
                    día. De la tarjeta de la cotización también, porque ahí se muestra lo que piden
                    los ítems hoy. Quedan guardadas como registro.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>¿Y los operarios de sonido, registro, acta?</h3>
                  <p>
                    No tienen nada que ver con esto. Los campos de cantidades de{" "}
                    <strong>Servicios Adicionales</strong> son <strong>personal</strong>, no
                    equipos. Son dos cosas separadas y conviene que sigan así.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>¿Puedo reservar un equipo específico por RFID desde la cotización?</h3>
                  <p>
                    No, y es intencional. De los ítems sale el tipo y la cantidad; la bodega elige
                    las unidades.
                  </p>
                </div>
                <div className="qa-item">
                  <h3>¿Puedo reservar un equipo que no venga de un ítem?</h3>
                  <p>
                    No desde la cotización. Los ítems son la única fuente: si hace falta apartar
                    algo suelto, lo hace la bodega desde Agendas › Logística.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <hr className="rule" />

          <section id="guia-pendiente" className="block pt">
            <div className="rail">
              <span className="numeral">09</span>
            </div>
            <div className="col">
              <div>
                <span className="eyebrow">Alcance</span>
                <h2>Lo que todavía no hace</h2>
              </div>
              <p className="lede">Vale tenerlo claro para no esperarlo.</p>
              <div className="scroller">
                <table>
                  <tbody>
                    <tr>
                      <td>
                        <strong>No lee RFID</strong>
                      </td>
                      <td>
                        Las unidades se asignan seleccionándolas de una lista, no escaneando
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>No adivina servicios nuevos</strong>
                      </td>
                      <td>
                        El mapeo ítem → equipo es una tabla explícita de diez servicios; uno nuevo
                        que requiera equipo hay que agregarlo en el código. El prefijo comercial
                        (PH/CIA/ESP/R) sí lo resuelve solo
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>No avisa por fuera de la aplicación</strong>
                      </td>
                      <td>
                        No hay correo ni WhatsApp cuando algo no se devuelve; hay que entrar a la
                        pestaña
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>No maneja mantenimiento ni daños</strong>
                      </td>
                      <td>
                        Un equipo que se daña se da de baja aparte, en{" "}
                        <em>Equipos por unidad</em>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>No cruza contra cotizaciones borradas</strong>
                      </td>
                      <td>Las reservas huérfanas se cancelan a mano</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="block">
            <div className="rail"></div>
            <div className="col">
              <div className="colophon">
                <p>
                  <strong>Reservas de equipos</strong> · Guía operativa del submódulo Reservas,
                  Agendas › Logística.
                </p>
                <p>
                  Quien vaya a tocar el código encuentra el detalle técnico —modelo de datos,
                  endpoints, transacciones y cómo cambiar el margen de días— en el{" "}
                  <code>README.md</code> del módulo de inventario, sección «Reservas de equipos».
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
