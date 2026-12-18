import { useState } from "react";
import {
  balance,
  categories,
  columns,
  questions,
  ratings,
  reportNotes,
  rounds,
  total,
  type Answers,
} from "./model";
import styles from "./feedback.module.css";

export const required = {
  code: "ENTER A SESSION CODE",
  crew: "CHOOSE YOUR CREW",
  summary: "ENTER A SUMMARY",
};

type Props = {
  answers: Answers;
  change: (key: string, value: string) => void;
  errors: string[];
  checkCode: () => void;
};

export function Fields({ answers, change, errors, checkCode }: Props) {
  const [expanded, setExpanded] = useState(false);
  function bind(key: string) {
    return {
      value: answers[key] ?? "",
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        change(key, event.target.value),
    };
  }
  function error(key: keyof typeof required) {
    return (
      errors.includes(key) && (
        <span id={key + "-error"} className={styles.error}>
          [✗] {required[key]}
        </span>
      )
    );
  }
  function choices(key: string, title: string, options: string[]) {
    return (
      <div
        role="radiogroup"
        aria-label={title}
        aria-required={key === "crew" || undefined}
        aria-invalid={errors.includes(key)}
        aria-describedby={errors.includes(key) ? key + "-error" : undefined}
      >
        <span>{title}</span>
        <div className={styles.choices}>
          {options.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name={key}
                value={option}
                required={key === "crew"}
                aria-describedby={errors.includes(key) ? key + "-error" : undefined}
                checked={answers[key] === option}
                onChange={() => change(key, option)}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
        {key === "crew" && error("crew")}
      </div>
    );
  }
  function notes(title: string, prompt?: string) {
    return (
      <label key={title}>
        {title}
        {prompt && <span className={styles.hint}>{prompt}</span>}
        <textarea rows={prompt ? 3 : 2} maxLength={20000} {...bind(title)} />
      </label>
    );
  }
  const count = Number(answers.rounds);
  return (
    <>
      <h3>SESSION</h3>
      <div className={styles.pair}>
        <div>
          <label>
            Session code
            <input
              name="code"
              required
              maxLength={24}
              {...bind("code")}
              onBlur={checkCode}
              aria-invalid={errors.includes("code")}
              aria-describedby={errors.includes("code") ? "code-error code-help" : "code-help"}
            />
          </label>
          {error("code")}
          <span id="code-help" className={styles.hint}>
            Use the same session code on both players&apos; feedback sheets.
          </span>
        </div>
        <label>
          Name (optional)
          <input maxLength={120} autoComplete="name" {...bind("name")} />
        </label>
      </div>
      <div className={styles.pair}>
        {choices("crew", "Crew", ["RED", "BLUE"])}
        <label>
          Category
          <select {...bind("category")}>
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <label>
          Summary
          <input
            name="summary"
            required
            maxLength={240}
            placeholder="One-line headline for your feedback"
            aria-invalid={errors.includes("summary")}
            aria-describedby={errors.includes("summary") ? "summary-error" : undefined}
            {...bind("summary")}
          />
        </label>
        {error("summary")}
      </div>
      <div role="group" aria-label="Rounds played">
        Rounds played
        <div className={styles.stepper}>
          <button
            type="button"
            aria-label="Decrease rounds"
            disabled={count <= 0}
            onClick={() => change("rounds", String(count - 1))}
          >
            [ - ]
          </button>
          <output aria-label="Rounds played">{String(count).padStart(2, "0")}</output>
          <button
            type="button"
            aria-label="Increase rounds"
            disabled={count >= 6}
            onClick={() => change("rounds", String(count + 1))}
          >
            [ + ]
          </button>
        </div>
      </div>
      {choices("result", "Result and how it ended", ["RED", "BLUE", "DRAW", "UNFINISHED"])}
      <label>
        Any withdrawal or wipe-out?
        <input {...bind("ending")} maxLength={500} />
      </label>
      <h3>RATINGS</h3>
      <p className={styles.hint}>1 = poor, 5 = great</p>
      <div className={styles.pair}>
        {ratings.map((key) => (
          <div key={key}>{choices(key, key, ["1", "2", "3", "4", "5"])}</div>
        ))}
      </div>
      <h3>QUESTIONS</h3>
      {questions.map(([title, prompt]) => notes(title, prompt))}
      <h3>BALANCE</h3>
      <div className={styles.pair}>{balance.slice(0, 4).map((title) => notes(title))}</div>
      {notes("Free notes")}
      <h3>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "▾" : "▸"} BATTLE REPORT (SHARED, OPTIONAL)
        </button>
      </h3>
      {expanded && (
        <>
          <label>
            Date
            <input type="date" {...bind("date")} />
          </label>
          <div className={styles.pair}>
            {["Setup minutes", "Play minutes"].map((title) => (
              <label key={title}>
                {title}
                <input inputMode="numeric" maxLength={4} {...bind(title)} />
              </label>
            ))}
          </div>
          <table aria-label="Battle report by round">
            <thead>
              <tr>
                <th scope="col">Rd</th>
                {columns.map((col) => (
                  <th scope="col" key={col}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rounds.map((round) => (
                <tr key={round}>
                  <th scope="row">Round {round}</th>
                  {columns.map((col, index) => {
                    const key = `Round ${round} ${col}`;
                    return (
                      <td key={key}>
                        <label>
                          <span>{col}</span>
                          {index === 0 ? (
                            <select aria-label={key} {...bind(key)}>
                              <option value="">—</option>
                              <option>RED</option>
                              <option>BLUE</option>
                            </select>
                          ) : index === 3 ? (
                            <textarea aria-label={key} rows={2} {...bind(key)} />
                          ) : (
                            <input
                              aria-label={key}
                              inputMode="numeric"
                              maxLength={3}
                              value={answers[key] ?? ""}
                              onChange={(event) => change(key, event.target.value.replace(/\D/g, ""))}
                            />
                          )}
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            TOTALS · RED {total(answers, "Red VP")} VP · BLUE {total(answers, "Blue VP")} VP
          </p>
          {reportNotes.map((title) => notes(title))}
        </>
      )}
    </>
  );
}
