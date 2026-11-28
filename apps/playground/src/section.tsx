import type { ReactNode } from "react";

export function Section(props: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{props.title}</h2>
      {props.description && <p className="muted">{props.description}</p>}
      {props.children}
    </section>
  );
}
