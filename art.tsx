import React from "react";
export const logo = (
  <div className="logo">
    <svg width="36" viewBox="0 0 40 40">
      <rect width="40" height="40" rx="12" fill="#142b4a" />
      <path fill="white" d="M6 10H14L20 24L26 10H34L24 31H16Z" />
      <path fill="#93bdf1" d="M16 31L26 10H34L24 31Z" />
    </svg>
    vestly<span>.</span>
  </div>
);
export function Mountain() {
  return (
    <svg
      aria-hidden="true"
      className="art"
      viewBox="0 0 600 340"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#9cc3ee" />
          <stop offset=".65" stopColor="#e5f1fe" />
          <stop offset="1" stopColor="#fff1cd" />
        </linearGradient>
        <g id="tree">
          <path d="M0 0L-6 15H-3L-9 26H-4L-11 40H11L4 26H9L3 15H6Z" />
        </g>
      </defs>
      <rect width="600" height="340" fill="url(#sky)" />
      <circle cx="415" cy="109" r="73" fill="#fff" opacity=".18" />
      <circle cx="415" cy="109" r="51" fill="#fff9e4" />
      <path
        fill="white"
        opacity=".6"
        d="M20 105Q25 94 51 96Q67 64 95 94Q121 89 134 105ZM446 81Q468 69 490 73Q505 50 538 72Q555 69 577 81Z"
      />
      <path
        fill="#a4c4e6"
        d="M0 145L65 106L162 177L254 128L325 162L430 116L491 148L560 108L600 130V340H0Z"
      />
      <path
        fill="#6f9bd0"
        d="M0 224L95 172L146 184L217 117L240 128L300 65L332 98L347 97L437 185L486 167L600 228V340H0Z"
      />
      <path
        fill="#416da6"
        d="M300 65L332 98L347 97L437 185L390 210L309 144L328 148L290 111Z"
      />
      <path
        fill="#f3f7fc"
        d="M240 128L300 65L332 98L347 97L384 134L345 117L339 125L300 92L299 110L285 104L266 129L260 119Z"
      />
      <path stroke="#18395c" strokeWidth="2" d="M300 66V29" />
      <path
        fill="#285d9c"
        d="M301 29Q317 24 332 32L324 39L330 46Q320 40 301 45Z"
      />
      <path
        fill="#5484bb"
        d="M0 162L120 204L172 181L318 239L485 194L600 150V340H0Z"
      />
      <path fill="#325c90" d="M0 203Q145 201 322 266Q460 212 600 193V340H0Z" />
      <path fill="#244771" d="M0 248Q215 293 600 215V340H0Z" />
      <path
        fill="#accdf1"
        d="M310 243Q428 257 306 277T371 340H234Q162 294 277 275T310 243"
      />
      {Array.from({ length: 45 }, (_, i) => {
        let x = i * 14,
          h = ((i * 37) % 55) + 10 + Math.abs(x - 300) * 0.19;
        return (
          <use
            key={i}
            href="#tree"
            transform={
              "translate(" +
              x +
              " " +
              (348 - h - Math.abs(x - 300) * 0.13) +
              ") scale(" +
              h / 40 +
              ")"
            }
            fill={i % 2 ? "#17375d" : "#1c4069"}
          />
        );
      })}
      <path
        fill="#142b4a"
        d="M0 288Q192 316 240 340H0ZM600 282Q428 300 363 340H600Z"
      />
      <path
        d="M145 63q8 -1 13 6q4 -8 13 -9m5 -13q7 0 10 5q3 -6 11 -6"
        fill="none"
        stroke="#355c88"
        strokeWidth="2"
      />
    </svg>
  );
}
