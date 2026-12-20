import { Fragment } from "react";

/** Puts React nodes (such as links) into a translated sentence at {name} placeholders. */
export function Rich({ text, parts }: { text: string; parts: Record<string, React.ReactNode> }) {
  return (
    <>
      {text.split(/(\{\w+\})/).map((chunk, i) => {
        const m = /^\{(\w+)\}$/.exec(chunk);
        return <Fragment key={i}>{m && m[1] in parts ? parts[m[1]] : chunk}</Fragment>;
      })}
    </>
  );
}
