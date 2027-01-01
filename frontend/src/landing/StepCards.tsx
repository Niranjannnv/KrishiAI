import type { CSSProperties } from "react";
import Cartoon from "./Cartoons";
import { content } from "./content";

const COLOURS = ["#cfe3d4", "#d3dff2", "#f6e8a3", "#f3d5dc", "#f5dcc6"];

export default function StepCards() {
  const middle = (content.steps.length - 1) / 2;
  return (
    <ol className="steps mx-auto flex max-w-[84rem] flex-col gap-2 px-5 md:flex-row md:gap-4">
      {content.steps.map((step, i) => (
        <li key={step.title} className="step-mover flex-1">
          <div
            className="step flex h-full flex-row items-center gap-4 rounded-3xl px-5 py-2 md:aspect-[3/4] md:h-auto md:flex-col md:items-stretch md:justify-between md:gap-2 md:p-5 lg:p-6"
            style={
              {
                backgroundColor: COLOURS[i % COLOURS.length],
                "--from-middle": i - middle,
                "--distance": Math.abs(i - middle) ** 2,
              } as CSSProperties
            }
          >
            <span className="font-pixel text-title md:text-title">{i + 1}</span>
            <Cartoon step={i} />
            <div className="flex-1 md:flex-none">
              <h3 className="text-body leading-tight font-semibold tracking-tight md:text-body">{step.title}</h3>
              <p className="mt-1 text-label leading-snug text-night/75 md:mt-2">{step.text}</p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
