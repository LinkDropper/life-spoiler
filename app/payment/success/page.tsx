"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { HeaderClient } from "@/components/landing";
import { Loading } from "@/components/loading";
import { trackPurchase } from "@/libs/analytics";
import {
  isYearlyEdition,
  resolveTargetYear,
} from "@/libs/fortune/yearly-editions";

import styles from "./page.module.css";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tPayment = useTranslations("payment");

  const [isConfirming, setIsConfirming] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(false);

  const paymentKey = searchParams.get("paymentKey");
  const orderId = searchParams.get("orderId");
  const amount = searchParams.get("amount");
  const profileId = searchParams.get("profileId");
  const fortuneType = searchParams.get("fortuneType") as
    | "yearly"
    | "lifetime"
    | "compatibility"
    | "past_life"
    | "yearly_2027"
    | "love"
    | null;
  const currency = (searchParams.get("currency") as "KRW" | "USD") || "KRW";

  const hasConfirmedRef = useRef(false);

  useEffect(() => {
    if (hasConfirmedRef.current) return;
    hasConfirmedRef.current = true;

    const confirmPayment = async () => {
      if (!paymentKey || !orderId || !amount) {
        setError(tPayment("missingPaymentInfo"));
        setIsConfirming(false);
        return;
      }

      try {
        const response = await fetch("/api/payment/confirm", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            paymentKey,
            orderId,
            amount: Number(amount),
            profileId: profileId ?? undefined,
            fortuneType: fortuneType ?? undefined,
            year:
              fortuneType && isYearlyEdition(fortuneType)
                ? resolveTargetYear(fortuneType)
                : undefined,
            currency,
          }),
        });

        const result: { alreadyProcessed?: boolean } = await response.json();

        if (!response.ok) {
          throw new Error(tPayment("confirmError"));
        }

        setIsConfirmed(true);

        // GA 결제 이벤트 전송. 새로고침 등으로 다시 들어온 이미 승인된 결제는 중복 집계하지 않는다
        if (!result.alreadyProcessed && orderId && amount && fortuneType) {
          trackPurchase({
            transaction_id: orderId,
            value: Number(amount),
            currency,
            items: [
              {
                item_id: fortuneType,
                item_name:
                  fortuneType === "compatibility"
                    ? tPayment("productNameCompatibility")
                    : fortuneType === "yearly"
                      ? tPayment("productNameYearly")
                      : fortuneType === "yearly_2027"
                        ? tPayment("productNameYearly2027")
                        : fortuneType === "past_life"
                          ? tPayment("productNamePastLife")
                          : fortuneType === "love"
                            ? tPayment("productNameLove")
                            : tPayment("productNameLifetime"),
                price: Number(amount),
                quantity: 1,
              },
            ],
          });
        }
      } catch {
        setError(tPayment("confirmError"));
      } finally {
        setIsConfirming(false);
      }
    };

    confirmPayment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleViewFortune = () => {
    if (profileId && fortuneType) {
      if (fortuneType === "compatibility") {
        router.push(`/compatibility/${profileId}/fortune/result`);
      } else if (fortuneType === "past_life") {
        router.push(`/fortune/past-life/${profileId}`);
      } else {
        router.push(`/fortune/${fortuneType}/${profileId}`);
      }
    } else {
      router.push("/home");
    }
  };

  const handleGoHome = () => {
    router.push("/home");
  };

  if (isConfirming) {
    return <Loading />;
  }

  if (error) {
    return (
      <div className={styles.page}>
        <HeaderClient />
        <main className={styles.main}>
          <div className={styles.resultCard}>
            <div className={styles.iconError}>
              <svg
                width="48"
                height="48"
                viewBox="0 0 48 48"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <circle
                  cx="24"
                  cy="24"
                  r="24"
                  fill="#FF6B6B"
                  fillOpacity="0.1"
                />
                <path
                  d="M24 16V26"
                  stroke="#FF6B6B"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle cx="24" cy="32" r="1.5" fill="#FF6B6B" />
              </svg>
            </div>
            <h2 className={styles.title}>{tPayment("confirmFailed")}</h2>
            <p className={styles.description}>{error}</p>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={handleGoHome}
            >
              {tPayment("goToProfiles")}
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <HeaderClient />
      <main className={styles.main}>
        <div className={styles.resultCard}>
          <div className={styles.iconSuccess}>
            <svg
              width="48"
              height="48"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle cx="24" cy="24" r="24" fill="#4ADE80" fillOpacity="0.1" />
              <path
                d="M16 24L22 30L32 18"
                stroke="#4ADE80"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h2 className={styles.title}>{tPayment("successTitle")}</h2>
          <p className={styles.description}>{tPayment("successDescription")}</p>

          {isConfirmed && (
            <div className={styles.orderSummary}>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>
                  {tPayment("orderNumber")}
                </span>
                <span className={styles.summaryValue}>{orderId}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryLabel}>
                  {tPayment("paidAmount")}
                </span>
                <span className={styles.summaryValue}>
                  {currency === "USD"
                    ? `$${Number(amount).toFixed(2)}`
                    : `${Number(amount).toLocaleString()}${tPayment("currency")}`}
                </span>
              </div>
            </div>
          )}

          <div className={styles.buttonGroup}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={handleViewFortune}
            >
              {tPayment("viewFortune")}
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleGoHome}
            >
              {tPayment("goToProfiles")}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<Loading />}>
      <PaymentSuccessContent />
    </Suspense>
  );
}
