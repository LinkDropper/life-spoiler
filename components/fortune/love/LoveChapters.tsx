"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { OneLinerAlert, SubSectionList } from "../common";
import { projectPins } from "@/libs/fortune/love-map";
import type { LoveFullResult } from "@/libs/hooks/fortune";

import styles from "./LoveChapters.module.css";

// ============================================================
// 연애 운세 v2 본편 장(章). 설계: specs/love-fortune-v2.md, 시안 "연애 운세 v2 시안" 캔버스
// LLM 출력 모양은 love-interpreter.ts schemaFor와 같다.
// ============================================================

type Sections = LoveFullResult["interpretation"]["sections"];
type Sheet = LoveFullResult["interpretation"]["sheet"];
type Frame = LoveFullResult["interpretation"]["frame"];

const str = (value: unknown): string =>
  typeof value === "string" ? value : "";
const list = <T,>(value: unknown): T[] =>
  Array.isArray(value) ? (value as T[]) : [];
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

const pad2 = (n: number): string => String(n).padStart(2, "0");

const Para = ({ text }: { text: string }) =>
  text ? <p className={styles.body}>{text}</p> : null;
/** 대사 칸은 말만 받고, 말한 사람은 화면이 붙인다 (프롬프트 쓰는 법 4) */
const Voice = ({ text, who }: { text: string; who: string }) => {
  const line = text.trim().replace(/^["“”']+|["“”']+$/g, "");
  return line ? (
    <p className={styles.voice}>
      {who} · “{line}”
    </p>
  ) : null;
};

interface ChapterProps {
  no: number;
  label: string;
  title: string;
  children: ReactNode;
}

export const LoveChapter = ({ no, label, title, children }: ChapterProps) => {
  const t = useTranslations("fortune.love.v2");
  return (
    <section className={styles.chapter} aria-labelledby={`love-ch-${no}`}>
      <div className={styles.chapterHead}>
        <span className={styles.chapterNo}>
          {t("chapterNo", { no, label })}
        </span>
        <h2 id={`love-ch-${no}`} className={styles.chapterTitle}>
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
};

// ============================================================
// 1장 누구를 (솔로): 운명의 상대
// ============================================================

interface PartnerProps {
  name: string;
  sheet: Sheet;
  section: Record<string, unknown> | undefined;
  imageUrl?: string | null;
  onFindFriend: () => void;
}

export const LovePartnerChapter = ({
  name,
  sheet,
  section,
  imageUrl,
  onFindFriend,
}: PartnerProps) => {
  const t = useTranslations("fortune.love.v2.partner");
  const s = obj(section);
  const profile = obj(s.profile);
  const ideal = sheet.idealType;
  return (
    <>
      <figure className={styles.photoFigure}>
        <div className={styles.photo}>
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={t("photoAlt", {
                keywords: sheet.partnerLook?.keywords.join(", ") ?? "",
              })}
              fill
              sizes="(max-width: 480px) 100vw, 448px"
              className={styles.photoImg}
            />
          ) : (
            <div className={styles.photoEmpty} aria-hidden="true" />
          )}
          <span className={styles.aiBadge}>{t("aiBadge")}</span>
          <div className={styles.photoCaption}>
            <span className={styles.photoOwner}>{t("owner", { name })}</span>
            {sheet.attract && (
              <span className={styles.photoTitle}>{sheet.attract.title}</span>
            )}
          </div>
        </div>
        {sheet.partnerLook && (
          <div className={styles.keywords}>
            {sheet.partnerLook.keywords.map((k) => (
              <span key={k} className={styles.keyword}>
                {k}
              </span>
            ))}
          </div>
        )}
        <figcaption className={styles.basis}>
          {t("basis", { basis: sheet.partnerLook?.basis ?? "" })}
        </figcaption>
      </figure>

      <article className={styles.box}>
        <span className={styles.boxTitle}>{t("profile")}</span>
        <dl className={styles.profileList}>
          <dt>{t("personality")}</dt>
          <dd>{str(profile.personality)}</dd>
          <dt>{t("firstDate")}</dt>
          <dd>{str(profile.firstDate)}</dd>
          <dt>{t("catchphrase")}</dt>
          <dd className={styles.quote}>
            {str(profile.catchphrase) && `"${str(profile.catchphrase)}"`}
          </dd>
          <dt>{t("withMe")}</dt>
          <dd>{str(profile.withMe)}</dd>
        </dl>
      </article>

      {ideal && (
        <div className={styles.stack}>
          <article className={styles.idealCard}>
            <Image
              src={`/images/love/types/${ideal.image}.png`}
              alt=""
              width={96}
              height={96}
              className={styles.idealArt}
            />
            <div className={styles.idealText}>
              <span className={styles.caption}>{t("idealLabel")}</span>
              <span className={styles.idealName}>
                {t("idealName", {
                  no: pad2(ideal.no),
                  name: ideal.name,
                })}
              </span>
              <span className={styles.idealLine}>{ideal.line}</span>
            </div>
          </article>
          <button
            type="button"
            className={styles.outlineButton}
            onClick={onFindFriend}
          >
            {t("findFriend", { name: ideal.name })}
          </button>
        </div>
      )}

      <AttractLasting sheet={sheet} section={s} frame="solo" />
    </>
  );
};

const AttractLasting = ({
  sheet,
  section,
  frame,
}: {
  sheet: Sheet;
  section: Record<string, unknown>;
  frame: Frame;
}) => {
  const t = useTranslations("fortune.love.v2.partner");
  const tv = useTranslations("fortune.love.v2.speaker");
  const solo = frame === "solo";
  return (
    <div className={styles.stack}>
      <h3 className={styles.subTitle}>
        {solo ? t("vsTitle") : t("vsTitleTogether")}
      </h3>
      {sheet.attract && (
        <article className={styles.person}>
          <span className={styles.caption}>
            {solo ? t("attract") : t("attractTogether")}
          </span>
          <span className={styles.personName}>{sheet.attract.title}</span>
          <Para text={str(obj(section.attract).scene)} />
          <Voice text={str(obj(section.attract).voice)} who={tv("person")} />
        </article>
      )}
      {sheet.lasting && (
        <article className={`${styles.person} ${styles.personAccent}`}>
          <span className={styles.captionAccent}>
            {solo ? t("lasting") : t("lastingTogether")}
          </span>
          <span className={styles.personName}>{sheet.lasting.title}</span>
          <Para text={str(obj(section.lasting).scene)} />
          <Voice text={str(obj(section.lasting).voice)} who={tv("person")} />
        </article>
      )}
    </div>
  );
};

// ============================================================
// 1장 우리 둘 (연애 중·기혼): 오래 편한 연인 체크리스트
// ============================================================

interface UsProps {
  sheet: Sheet;
  frame: Frame;
  section: Record<string, unknown> | undefined;
  onAskPartner: () => void;
  onCompatibility: () => void;
}

export const LoveUsChapter = ({
  sheet,
  frame,
  section,
  onAskPartner,
  onCompatibility,
}: UsProps) => {
  const t = useTranslations("fortune.love.v2.us");
  const s = obj(section);
  const items = list<Record<string, unknown>>(s.checklist);
  const [checked, setChecked] = useState<boolean[]>(() =>
    items.map(() => false)
  );
  const who = frame === "married" ? "spouse" : "partner";
  const count = checked.filter(Boolean).length;
  const firstEmpty = items.findIndex((_, i) => !checked[i]);
  const ideal = sheet.idealType;
  return (
    <>
      <article className={styles.checkCard}>
        <div className={styles.checkHead}>
          <span className={styles.caption}>{t(`checkLabel.${who}`)}</span>
          <span className={styles.checkTitle}>{t(`checkTitle.${who}`)}</span>
        </div>
        <ul className={styles.checkList}>
          {items.map((item, i) => (
            <li key={i}>
              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  className={styles.checkInput}
                  checked={checked[i] ?? false}
                  onChange={() =>
                    setChecked((prev) => prev.map((v, j) => (j === i ? !v : v)))
                  }
                />
                <span className={styles.checkBox} aria-hidden="true" />
                <span className={styles.checkText}>{str(item.item)}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className={styles.checkCount} aria-live="polite">
          <span>{t(`checkCount.${who}`)}</span>
          <span className={styles.checkScore}>
            {count} / {items.length}
          </span>
        </div>
        {firstEmpty >= 0 && (
          <div className={styles.tip}>
            <span className={styles.captionAccent}>
              {t("tipLabel", { item: str(items[firstEmpty]?.item) })}
            </span>
            <Para text={str(items[firstEmpty]?.tip)} />
          </div>
        )}
        <button
          type="button"
          className={styles.ghostButton}
          onClick={onAskPartner}
        >
          {t(`askPartner.${who}`)}
        </button>
      </article>
      <p className={styles.basis}>{t("basis")}</p>

      <AttractLasting sheet={sheet} section={s} frame={frame} />

      {ideal && (
        <div className={styles.stack}>
          <article className={styles.idealCard}>
            <Image
              src={`/images/love/types/${ideal.image}.png`}
              alt=""
              width={96}
              height={96}
              className={styles.idealArt}
            />
            <div className={styles.idealText}>
              <span className={styles.caption}>{t("idealLabel")}</span>
              <span className={styles.idealName}>
                {t("idealName", { no: pad2(ideal.no), name: ideal.name })}
              </span>
              <span className={styles.idealLine}>{ideal.line}</span>
            </div>
          </article>
        </div>
      )}

      <button
        type="button"
        className={styles.linkCard}
        onClick={onCompatibility}
      >
        <span className={styles.linkCardText}>
          <span className={styles.linkCardTitle}>
            {t(`compatTitle.${who}`)}
          </span>
          <span className={styles.linkCardDesc}>{t(`compatDesc.${who}`)}</span>
        </span>
        <Chevron />
      </button>
    </>
  );
};

const Chevron = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
    className={styles.chevron}
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
);

// ============================================================
// 2장 언제: 카운트다운 + 10년 타임라인 + 나이대별 계절
// ============================================================

const useNow = (intervalMs: number): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
};

const DAY = 86400000;

export const LoveCountdown = ({
  startsAt,
  label,
  date,
}: {
  startsAt: number;
  label: string;
  date: string;
}) => {
  const t = useTranslations("fortune.love.v2.when");
  const now = useNow(1000);
  const left = Math.max(0, Math.floor((startsAt - now) / 1000));
  const units = [
    { key: "days", value: String(Math.floor(left / 86400)) },
    { key: "hours", value: pad2(Math.floor((left % 86400) / 3600)) },
    { key: "minutes", value: pad2(Math.floor((left % 3600) / 60)) },
    { key: "seconds", value: pad2(left % 60) },
  ] as const;
  return (
    <div className={styles.countdown}>
      <span className={styles.countLabel}>{label}</span>
      <div
        className={styles.countGrid}
        role="timer"
        aria-label={t("timerAria", {
          days: Math.floor(left / 86400),
        })}
      >
        {units.map((u, i) => (
          <div key={u.key} className={styles.countCell}>
            <span className={i === 0 ? styles.countNumAccent : styles.countNum}>
              {u.value}
            </span>
            <span className={styles.countUnit}>{t(`unit.${u.key}`)}</span>
          </div>
        ))}
      </div>
      <span className={styles.countDate}>{date}</span>
      <span className={styles.countNote}>{t("countNote")}</span>
    </div>
  );
};

const formatDateKst = (ms: number): { y: number; m: number; d: number } => {
  const date = new Date(ms + 9 * 3600000);
  return {
    y: date.getUTCFullYear(),
    m: date.getUTCMonth() + 1,
    d: date.getUTCDate(),
  };
};

interface WhenProps {
  sheet: Sheet;
  frame: Frame;
  section: Record<string, unknown> | undefined;
}

export const LoveWhenChapter = ({ sheet, frame, section }: WhenProps) => {
  const t = useTranslations("fortune.love.v2.when");
  const s = obj(section);
  const together = frame !== "solo";
  const mode = together ? "together" : "solo";
  const { timeline } = sheet;
  const { next } = timeline;
  const texts = new Map(
    [
      ...list<Record<string, unknown>>(s.seasons),
      ...list<Record<string, unknown>>(s.rests),
    ].map((x) => [Number(x.year), x])
  );
  const marked = timeline.years.filter((y) => y.kind !== "none");
  const nextDate = next ? formatDateKst(next.startsAt) : undefined;
  return (
    <>
      {timeline.inSeasonNow && (
        <p className={styles.nowBadge}>
          {t(`nowInSeason.${mode}`, { year: timeline.years[0]?.year ?? 0 })}
        </p>
      )}
      {next && nextDate ? (
        next.startsAt - Date.now() > 3 * 365 * DAY ? (
          <div className={styles.countdown}>
            <span className={styles.countLabel}>{t(`countLabel.${mode}`)}</span>
            <span className={styles.countYear}>
              {t("yearOnly", { year: next.year })}
            </span>
            <span className={styles.countNote}>{t("countNote")}</span>
          </div>
        ) : (
          <LoveCountdown
            startsAt={next.startsAt}
            label={t(`countLabel.${mode}`)}
            date={t(`countDate.${mode}`, nextDate)}
          />
        )
      ) : (
        <div className={styles.countdown}>
          <span className={styles.countLabel}>{t(`noSeason.${mode}`)}</span>
        </div>
      )}

      <div className={styles.stack}>
        <span className={styles.subTitle}>{t(`timelineTitle.${mode}`)}</span>
        <ol className={styles.yearGrid}>
          {timeline.years.map((y) => (
            <li
              key={y.year}
              className={
                y.kind === "season"
                  ? `${styles.yearCell} ${styles[`yearStar${y.stars}`]}`
                  : y.kind === "rest"
                    ? `${styles.yearCell} ${together ? styles.yearCaution : styles.yearRest}`
                    : styles.yearCell
              }
            >
              <span className={styles.yearNum}>{y.year}</span>
              <span
                className={styles.yearMark}
                aria-label={
                  y.kind === "season"
                    ? t("starsAria", { stars: y.stars })
                    : y.kind === "rest"
                      ? t(`rest.${mode}`)
                      : t("none")
                }
              >
                {y.kind === "season"
                  ? "★".repeat(y.stars)
                  : y.kind === "rest"
                    ? t(`rest.${mode}`)
                    : "·"}
              </span>
            </li>
          ))}
        </ol>
        {together && (
          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <span className={styles.legendSeason} aria-hidden="true" />
              {t("legendSeason")}
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendCaution} aria-hidden="true" />
              {t("legendCaution")}
            </span>
          </div>
        )}
      </div>

      <div className={styles.yearDetails}>
        {marked.map((y) => {
          const text = obj(texts.get(y.year));
          const rest = y.kind === "rest";
          return (
            <div
              key={y.year}
              className={
                rest && together ? styles.yearDetailCaution : styles.yearDetail
              }
            >
              <div className={styles.itemHead}>
                <span className={rest ? styles.chip : styles.chipAccent}>
                  {rest
                    ? t("restChip", { year: y.year, label: t(`rest.${mode}`) })
                    : t("seasonChip", {
                        year: y.year,
                        stars: "★".repeat(y.stars),
                      })}
                </span>
                <span className={styles.itemTitle}>{str(text.title)}</span>
              </div>
              <Para text={str(text.body)} />
              {str(text.todo) && (
                <p
                  className={
                    rest && together ? styles.todoCaution : styles.voice
                  }
                >
                  {t(rest && together ? "prepare" : "todo", {
                    todo: str(text.todo),
                  })}
                </p>
              )}
              {!rest && y.reasons[0] && (
                <p className={styles.basis}>
                  {t("reasonBasis", {
                    reason: t(`reason.${y.reasons[0]}`),
                  })}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
};

// ============================================================
// 3장 어디서: 인연 지도 / 데이트 지도
// ============================================================

interface WhereProps {
  sheet: Sheet;
  frame: Frame;
  section: Record<string, unknown> | undefined;
  map: LoveFullResult["interpretation"]["map"];
}

export const LoveWhereChapter = ({
  sheet,
  frame,
  section,
  map,
}: WhereProps) => {
  const t = useTranslations("fortune.love.v2.where");
  const s = obj(section);
  const together = frame !== "solo";
  const mode = together ? "together" : "solo";
  const { region, places: picked } = map;
  const pins = useMemo(() => projectPins(picked.map((p) => p.place)), [picked]);
  const scenes = list<Record<string, unknown>>(s.places);
  return (
    <>
      <div className={styles.regionRow}>
        <span className={styles.regionLabel}>{t(`regionPicked.${mode}`)}</span>
        <span className={styles.regionValue}>{t(`regions.${region}`)}</span>
      </div>

      <div
        className={styles.map}
        role="img"
        aria-label={t("mapAria", {
          region: t(`regions.${region}`),
          places: picked.map((p) => p.place.name).join(", "),
        })}
      >
        <svg
          className={styles.mapBg}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M-5 38 C 18 30, 32 44, 50 38 S 80 30, 105 36"
            className={styles.mapRiver}
          />
          <path
            d="M12 0 L 34 100 M 0 62 L 100 54 M 66 0 L 58 100 M 0 18 L 100 12 M 86 0 L 94 100"
            className={styles.mapRoad}
          />
        </svg>
        {picked.map((p, i) => (
          <span
            key={p.place.name}
            className={
              p.slot.kind === "lasting"
                ? styles.pin
                : `${styles.pin} ${styles.pinShort}`
            }
            style={{
              left: `${(pins[i]?.x ?? 0.5) * 100}%`,
              top: `${(pins[i]?.y ?? 0.5) * 100}%`,
            }}
            aria-hidden="true"
          >
            <span className={styles.pinNo}>{i + 1}</span>
          </span>
        ))}
        <div className={styles.mapLegend} aria-hidden="true">
          <span className={styles.legendItem}>
            <span className={styles.dotLasting} />
            {t(`kind.${mode}.lasting`)}
          </span>
          <span className={styles.legendItem}>
            <span className={styles.dotShort} />
            {t(`kind.${mode}.short`)}
          </span>
        </div>
      </div>

      <ol className={styles.placeList}>
        {picked.map((p, i) => (
          <li key={p.place.name} className={styles.placeItem}>
            <span
              className={
                p.slot.kind === "lasting"
                  ? styles.placeNo
                  : `${styles.placeNo} ${styles.placeNoShort}`
              }
            >
              {i + 1}
            </span>
            <span className={styles.placeText}>
              <span className={styles.placeArea}>{p.place.area}</span>
              <span className={styles.placeName}>{p.place.name}</span>
              <span
                className={
                  p.slot.kind === "lasting"
                    ? styles.captionAccent
                    : styles.captionBlue
                }
              >
                {t("placeMeta", {
                  type: t(`type.${p.slot.type}`),
                  kind: t(`kind.${mode}.${p.slot.kind}`),
                })}
              </span>
              <Para text={str(obj(scenes[i]).scene)} />
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.basis}>{t("disclaimer")}</p>

      <div className={styles.box}>
        <span className={styles.boxTitle}>{t(`charmTitle.${mode}`)}</span>
        <div className={styles.split} aria-hidden="true">
          <span
            className={styles.splitLasting}
            style={{ width: `${sheet.charmLasting}%` }}
          />
          <span
            className={styles.splitShort}
            style={{ width: `${100 - sheet.charmLasting}%` }}
          />
        </div>
        <div className={styles.splitLabels}>
          <span className={styles.captionAccent}>
            {t(`charmLasting.${mode}`, { percent: sheet.charmLasting })}
          </span>
          <span className={styles.captionBlue}>
            {t(`charmShort.${mode}`, { percent: 100 - sheet.charmLasting })}
          </span>
        </div>
        <Para text={str(s.charm)} />
      </div>
    </>
  );
};

// ============================================================
// 4장 나는: 썸(첫 석 달·처음 만났을 때) → 스킨십 → 싸움 + 사용설명서
// ============================================================

interface MeProps {
  name: string;
  sheet: Sheet;
  frame: Frame;
  sections: Sections;
  onSendManual: () => void;
}

export const LoveMeChapter = ({
  name,
  sheet,
  frame,
  sections,
  onSendManual,
}: MeProps) => {
  const t = useTranslations("fortune.love.v2.me");
  const tv = useTranslations("fortune.love.v2.speaker");
  const some = obj(sections.love_some);
  const skinship = obj(sections.love_skinship);
  const conflict = obj(sections.love_conflict);
  const manual = obj(sections.love_manual);
  return (
    <>
      <div className={styles.act}>
        <div className={styles.actHead}>
          <span className={styles.actNo}>
            {t("act", { no: 1, arc: t(`arc.${frame}`) })}
          </span>
          <h3 className={styles.actTitle}>
            {t(`act1.${frame}`)}
            {str(some.headline) && ` · ${str(some.headline)}`}
          </h3>
        </div>
        <ol className={styles.steps}>
          {list<Record<string, unknown>>(some.steps).map((step, i) => (
            <li key={i} className={styles.step}>
              <span className={styles.stepNo} aria-hidden="true">
                {i + 1}
              </span>
              <div className={styles.stepBody}>
                <span className={styles.stepTitle}>{str(step.stage)}</span>
                <Para text={str(step.scene)} />
                <Voice text={str(step.partnerVoice)} who={tv(frame)} />
              </div>
            </li>
          ))}
        </ol>
        {str(some.oneLiner) && (
          <OneLinerAlert label={t("oneLiner")} text={str(some.oneLiner)} />
        )}
      </div>

      <div className={styles.act}>
        <div className={styles.actHead}>
          <span className={styles.actNo}>
            {t("act", { no: 2, arc: t(`arc.${frame}`) })}
          </span>
          <h3 className={styles.actTitle}>
            {t(`act2.${frame}`)}
            {str(skinship.headline) && ` · ${str(skinship.headline)}`}
          </h3>
        </div>
        <div className={styles.gauge}>
          <div className={styles.gaugeHead}>
            <span className={styles.gaugeScore}>
              {t(`gauge.${frame === "solo" ? "solo" : "together"}`, {
                score: sheet.skinship.score,
              })}
            </span>
            <span className={styles.gaugeText}>{sheet.skinship.text}</span>
          </div>
          <div
            className={styles.track}
            role="meter"
            aria-label={t(`act2.${frame}`)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={sheet.skinship.score}
          >
            <div
              className={styles.fill}
              style={{ width: `${sheet.skinship.score}%` }}
            />
            <span className={styles.mid} aria-hidden="true" />
          </div>
        </div>
        {list<Record<string, unknown>>(skinship.steps).map((step, i) => (
          <div key={i} className={styles.item}>
            <div className={styles.itemHead}>
              <span className={styles.chip}>{str(step.timing)}</span>
              <span className={styles.itemTitle}>{str(step.moment)}</span>
            </div>
            <Para text={str(step.scene)} />
          </div>
        ))}
        <div className={styles.item}>
          <span className={styles.itemTitle}>{t("expression")}</span>
          <Para text={str(skinship.expressionStyle)} />
        </div>
        {str(skinship.antidote) && (
          <OneLinerAlert label={t("speedDiff")} text={str(skinship.antidote)} />
        )}
      </div>

      <div className={styles.act}>
        <span className={styles.actNo}>
          {t("act", { no: 3, arc: t(`arc.${frame}`) })}
        </span>
        <div className={styles.cardRow}>
          <div className={styles.playCard} aria-hidden="true">
            {sheet.conflict.card}
          </div>
          <div className={styles.cardText}>
            <span className={styles.caption}>{t("conflictMine")}</span>
            <h3 className={styles.actTitle}>{str(conflict.judgment)}</h3>
            <span className={styles.caption}>{sheet.conflict.label}</span>
          </div>
        </div>
        <SubSectionList
          items={list<{ heading: string; body: string }>(conflict.subSections)}
        />
        {str(conflict.antidote) && (
          <OneLinerAlert label={t("antidote")} text={str(conflict.antidote)} />
        )}
      </div>

      <article className={styles.manual}>
        <div className={styles.manualHead}>
          <span className={styles.manualTitle}>
            {t("manualTitle", { name })}
          </span>
          <span className={styles.caption}>{t(`manualTo.${frame}`)}</span>
        </div>
        <div className={styles.manualBlock}>
          <span className={styles.captionAccent}>{t("likes")}</span>
          <ul className={styles.manualList}>
            {list<Record<string, unknown>>(manual.likes).map((x, i) => (
              <li key={i}>
                <span className={styles.manualItem}>{str(x.item)}</span>
                <span className={styles.manualWhy}>{str(x.why)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.manualBlock}>
          <span className={styles.captionAccent}>{t("hard")}</span>
          <ul className={styles.manualList}>
            {list<Record<string, unknown>>(manual.hard).map((x, i) => (
              <li key={i}>
                <span className={styles.manualItem}>{str(x.item)}</span>
                <span className={styles.manualWhy}>{str(x.why)}</span>
              </li>
            ))}
          </ul>
        </div>
        {str(manual.soothe) && (
          <div className={styles.soothe}>
            <span className={styles.captionAccent}>{t("soothe")}</span>
            <span>{str(manual.soothe)}</span>
          </div>
        )}
        <button
          type="button"
          className={
            frame === "solo" ? styles.ghostButton : styles.primaryButton
          }
          onClick={onSendManual}
        >
          {t(`manualSend.${frame}`)}
        </button>
      </article>
    </>
  );
};

// ============================================================
// 5장 그래서: 처방
// ============================================================

export const LovePrescriptionChapter = ({
  section,
}: {
  section: Record<string, unknown> | undefined;
}) => {
  const t = useTranslations("fortune.love.v2.prescription");
  const s = obj(section);
  return (
    <>
      {str(s.judgment) && (
        <h3 className={styles.actTitle}>{str(s.judgment)}</h3>
      )}
      <ol className={styles.actions}>
        {list<Record<string, unknown>>(s.actions).map((a, i) => (
          <li key={i} className={styles.action}>
            <span className={styles.actionHead}>
              <span className={styles.actionNo} aria-hidden="true">
                {i + 1}
              </span>
              <span className={styles.itemTitle}>{str(a.title)}</span>
            </span>
            <Para text={str(a.scene)} />
          </li>
        ))}
      </ol>
      {str(s.closing) && (
        <OneLinerAlert label={t("closing")} text={str(s.closing)} />
      )}
    </>
  );
};
