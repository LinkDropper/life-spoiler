"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { SectionHeader } from "../common";

import styles from "./LoveExtras.module.css";

const CHAPTERS = ["who", "when", "where", "me"] as const;

const LockIcon = () => (
  <svg
    className={styles.lockIcon}
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
  >
    <rect
      x="4"
      y="9"
      width="12"
      height="8"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M7 9V6.5a3 3 0 0 1 6 0V9"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  </svg>
);

/** 예고편 끝의 "본편에서 답해 드려요" 목록 */
interface LoveLockedListProps {
  name: string;
  frame: "solo" | "dating" | "married";
}

export const LoveLockedList = ({ name, frame }: LoveLockedListProps) => {
  const t = useTranslations("fortune.love");
  const [expanded, setExpanded] = useState(true);

  return (
    <>
      <SectionHeader
        title={t("locked.title")}
        expanded={expanded}
        onToggle={() => setExpanded((v) => !v)}
      />
      {expanded && (
        <section className={styles.locked}>
          <p className={styles.lockedDesc}>{t("locked.desc", { name })}</p>
          <ul className={styles.rows}>
            {CHAPTERS.map((item) => (
              <li key={item} className={styles.row}>
                <span className={styles.rowText}>
                  <span className={styles.rowTitle}>
                    {t(`v2.locked.${frame}.${item}.title`)}
                  </span>
                  <span className={styles.rowDesc}>
                    {t(`v2.locked.${frame}.${item}.desc`)}
                  </span>
                </span>
                <LockIcon />
                <span className={styles.srOnly}>{t("locked.srLocked")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};
