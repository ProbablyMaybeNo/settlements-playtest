import { Fragment } from "react";
import { TuiPips } from "../terminal/TuiPips";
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
  summary: "ENTER A SUMMARY",
};

type Props = {
  full: boolean;
  answers: Answers;
  change: (key: string, value: string) => void;
  errors: string[];
};

export function Fields({ full, answers, change, errors }: Props) {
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
  function notes(title: string, prompt?: string) {
    return (
      <label key={title}>
        {title}
        {prompt && <span className={styles.hint}>{prompt}</span>}
        <textarea rows={prompt ? 3 : 2} maxLength={20000} {...bind(title)} />
      </label>
    );
  }
  return (
    <>
      {!full ? (
        <>
          <label>
            Topic
            <select {...bind("topic")}>
              {["General", "Confusing rule", "Balance", "App UX", "Bug"].map((topic) => (
                <option key={topic}>{topic}</option>
              ))}
            </select>
          </label>
          <label>
            Quick rating (optional)
            <select {...bind("quickRating")}>
              <option value="">—</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <div role="group" aria-label="Category" className={styles.categories}>
          {categories.map((category, index) => (
            <Fragment key={category}>
              {index > 0 && <span aria-hidden>|</span>}
              <button
                type="button"
                aria-pressed={answers.category === category}
                onClick={() => change("category", category)}
              >
                {index === 0 && <span aria-hidden>&lt; </span>}
                {category}
                {index === categories.length - 1 && <span aria-hidden> &gt;</span>}
              </button>
            </Fragment>
          ))}
        </div>
      )}
      <label>
        {full ? "Summary" : "Summary · What happened?"}
        <input
          name="summary"
          required
          maxLength={240}
          placeholder="What happened?"
          aria-invalid={errors.includes("summary")}
          aria-describedby={errors.includes("summary") ? "summary-error" : undefined}
          {...bind("summary")}
        />
      </label>
      {error("summary")}
      {full && (
        <label>
          Crew / scenario
          <input name="crew" list="crews" maxLength={120} {...bind("crew")} />
          <datalist id="crews">
            <option value="RED" />
            <option value="BLUE" />
            <option value="Lights at the Gate" />
          </datalist>
        </label>
      )}
      {full && (
        <>
          <div className={styles.pair}>
            <label>
              Session code
              <input name="code" maxLength={24} {...bind("code")} />
            </label>
            <label>
              Name (optional)
              <input maxLength={120} autoComplete="name" {...bind("name")} />
            </label>
          </div>
          <div className={styles.pair}>
            <label>
              Rounds played
              <select {...bind("rounds")}>
                {[0, ...rounds].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Result and how it ended
              <select {...bind("result")}>
                <option value="">—</option>
                <option>RED</option>
                <option>BLUE</option>
                <option>DRAW</option>
                <option>UNFINISHED</option>
              </select>
            </label>
          </div>
          <label>
            Any withdrawal or wipe-out?
            <input {...bind("ending")} maxLength={500} />
          </label>
          <h3>ratings · 1 poor – 5 great</h3>
          <div>
            {ratings.map((key) => (
              <div key={key} className={styles.rating}>
                {key}
                <TuiPips
                  label={key}
                  max={5}
                  value={Number(answers[key]) || 0}
                  rating
                  onChange={(n) => change(key, String(n))}
                />
              </div>
            ))}
          </div>
          <details>
            <summary>packet questions ({questions.length})</summary>
            {questions.map(([title, prompt]) => notes(title, prompt))}
          </details>
          <details>
            <summary>balance notes</summary>
            {balance.map((title) => notes(title))}
          </details>
          <details>
            <summary>battle report (shared, optional)</summary>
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
          </details>
        </>
      )}
    </>
  );
}
