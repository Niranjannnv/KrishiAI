import type { CSSProperties } from "react";
import { content } from "./content";

const COLOURS = ["#cfe3d4", "#d3dff2", "#f6e8a3", "#f3d5dc", "#f5dcc6"];

export default function StepCards() {
  const middle = (content.steps.length - 1) / 2;
  return (
    <ol className="steps mx-auto flex max-w-[84rem] flex-col gap-2 px-5 md:flex-row md:gap-4">
      {content.steps.map((step, i) => (
        <li key={step.title} className="step-mover flex-1">
          <div
            className="step flex h-full flex-row items-center gap-4 rounded-3xl px-5 py-3 md:aspect-[3/4] md:h-auto md:flex-col md:items-start md:justify-between md:p-6"
            style={
              {
                backgroundColor: COLOURS[i % COLOURS.length],
                "--from-middle": i - middle,
                "--distance": Math.abs(i - middle) ** 2,
              } as CSSProperties
            }
          >
            <span className="font-pixel text-title md:text-title">{i + 1}</span>
            <div>
              <h3 className="text-body leading-tight font-semibold tracking-tight md:text-body">{step.title}</h3>
              <p className="mt-1 text-label leading-snug text-night/75 md:mt-2">{step.text}</p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
