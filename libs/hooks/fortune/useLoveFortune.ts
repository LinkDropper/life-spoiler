"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { toLoveCard } from "@/libs/fortune/love-card";
import type { LoveCardData } from "@/libs/fortune/love-card";
import type { LovePreviewPayload } from "@/libs/fortune/preview-payload";
import {
  useIsProfilesLoaded,
  useProfileActions,
  useProfileById,
} from "@/libs/stores/profile";
import type { LoveFortuneData } from "@/libs/supabase/fortune";
import { useAuthStatus } from "@/libs/stores/user";

import type { ProfileData, ShareProfileData } from "./types";

/** 본편 응답: 저장 데이터 + 유형 카드 */
export type LoveFullResult = LoveFortuneData & { card: LoveCardData };
export type LovePreviewResult = LovePreviewPayload;

interface UseLoveFortuneReturn<T> {
  isLoading: boolean;
  error: string | null;
  result: T | null;
  profile: ProfileData | null;
  profileId: string;
}

/**
 * 연애 운세 예고편·본편 데이터. 같은 API를 부르고, 서버가 결제 여부에 따라 잘라서 준다.
 * - 예고편(mode "preview"): 이미 결제했으면 본편으로 보낸다.
 * - 본편(mode "full"): 결제 전이면 예고편으로 보낸다.
 */
export const useLoveFortune = <M extends "preview" | "full">(
  mode: M,
  errorMessage: string
): UseLoveFortuneReturn<
  M extends "preview" ? LovePreviewResult : LoveFullResult
> => {
  type Result = M extends "preview" ? LovePreviewResult : LoveFullResult;
  const params = useParams();
  const router = useRouter();
  const authStatus = useAuthStatus();
  const profileId = params.profileId as string;

  const cachedProfile = useProfileById(profileId);
  const isProfilesLoaded = useIsProfilesLoaded();
  const { fetchProfiles } = useProfileActions();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const profileRef = useRef(cachedProfile);
  profileRef.current = cachedProfile;
  const errorRef = useRef(errorMessage);
  errorRef.current = errorMessage;
  const hasFetchedRef = useRef(false);

  useEffect(() => {
    if (authStatus === "authenticated" && !isProfilesLoaded) {
      fetchProfiles();
    }
  }, [authStatus, isProfilesLoaded, fetchProfiles]);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (authStatus !== "authenticated" || !isProfilesLoaded) return;

    const target = profileRef.current;
    if (!target) {
      setError(errorRef.current);
      setIsLoading(false);
      return;
    }

    const hasPaid = target.fortunes?.some(
      (f) => f.fortune_type === "love" && f.paid_at !== null
    );
    if (mode === "preview" && hasPaid) {
      router.replace(`/fortune/love/${profileId}`);
      return;
    }

    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    const run = async () => {
      try {
        const res = await fetch("/api/interpret/love", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: target.name,
            birthDate: target.birth_date,
            birthTime: target.birth_time_unknown
              ? "unknown"
              : target.birth_time?.slice(0, 5) || "unknown",
            gender: target.gender,
            calendarType: target.calendar_type,
            ...(target.relationship_status && {
              relationshipStatus: target.relationship_status,
            }),
            ...(target.relationship_status_custom && {
              relationshipStatusCustom: target.relationship_status_custom,
            }),
            profileId: target.id,
            language: "ko",
          }),
        });
        if (!res.ok) throw new Error(errorRef.current);
        const body = await res.json();

        if (mode === "preview" && body.isPaid) {
          router.replace(`/fortune/love/${profileId}`);
          return;
        }
        if (mode === "full" && !body.isPaid) {
          router.replace(`/fortune/love/preview/${profileId}`);
          return;
        }
        setResult(body.data as Result);
      } catch {
        setError(errorRef.current);
      } finally {
        setIsLoading(false);
      }
    };
    run();
  }, [authStatus, isProfilesLoaded, mode, profileId, router]);

  return {
    isLoading: authStatus === "loading" || isLoading || !isProfilesLoaded,
    error,
    result,
    profile: cachedProfile ?? null,
    profileId,
  };
};

interface UseLoveShareReturn {
  isLoading: boolean;
  error: string | null;
  result: LoveFullResult | null;
  profile: ShareProfileData | null;
  profileId: string;
  handleCheckMyFortune: () => void;
}

/** 공유 페이지: 결제된 결과만 공개 API로 가져온다 */
export const useLoveShare = (errorMessage: string): UseLoveShareReturn => {
  const params = useParams();
  const router = useRouter();
  const profileId = params.profileId as string;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LoveFullResult | null>(null);
  const [profile, setProfile] = useState<ShareProfileData | null>(null);
  const errorRef = useRef(errorMessage);
  errorRef.current = errorMessage;

  useEffect(() => {
    const run = async () => {
      try {
        const res = await fetch(`/api/fortune/${profileId}?type=love`);
        if (!res.ok) throw new Error(errorRef.current);
        const body = await res.json();
        const fortune = body.data.fortune as LoveFortuneData;
        // v1 결과(장 구성이 다름)는 공유 화면에 그리지 않는다. 본인이 다시 열면 v2로 새로 만든다.
        if (fortune.version !== 2 || !fortune.interpretation?.map) {
          throw new Error(errorRef.current);
        }
        setProfile(body.data.profile);
        setResult({
          ...fortune,
          card: toLoveCard(fortune.interpretation.sheet),
        });
      } catch {
        setError(errorRef.current);
      } finally {
        setIsLoading(false);
      }
    };
    run();
  }, [profileId]);

  // 받은 사람은 프로필을 만들고 바로 연애 운세 예고편으로 간다 (specs/love-fortune.md)
  const handleCheckMyFortune = useCallback(() => {
    router.push("/profile/setup?type=love");
  }, [router]);

  return { isLoading, error, result, profile, profileId, handleCheckMyFortune };
};
