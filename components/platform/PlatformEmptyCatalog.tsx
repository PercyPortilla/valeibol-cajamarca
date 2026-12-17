"use client";

import Link from "next/link";
import { Query } from "@lucasmarkes/hairline/react";
import SpotlightCard from "@/components/react-bits/SpotlightCard";
import styles from "./PlatformEmptyCatalog.module.css";

export function PlatformEmptyCatalog({ title, detail, filtered }: { title: string; detail: string; filtered: boolean }) {
  return (
    <SpotlightCard
      className={styles.card}
      spotlightColor="var(--catalog-accent)"
      intensity={0.04}
      borderGlow={0.18}
      proximity={0}
      flare={false}
      ambient={false}
      grain={0}
      theme="dark"
    >
      <Query className={styles.figure} theme="dark" intensity={0.22} play={false} tabIndex={-1} aria-hidden="true" />
      <div className={styles.copy}>
        <h3>{title}</h3>
        <p>{detail}</p>
        {filtered && <Link className="button button--secondary" href="/buscar">Ver todos los deportes</Link>}
      </div>
    </SpotlightCard>
  );
}
