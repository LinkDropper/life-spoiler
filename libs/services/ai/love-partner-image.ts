import { env } from "@/env";
import { createServerClient } from "@/libs/supabase";

import { AIError } from "./errors";

// ============================================================
// 연애 운세 v2 운명의 상대 사진 (사실적인 가상 인물). specs/love-fortune-v2.md 1-1
// - 같은 명반이면 같은 사진: 프로필마다 한 번 만들어 저장하고 다시 쓴다.
// - 얼굴형·인상·분위기·스타일 키워드만 넘긴다. 체형·피부색·실존 인물 이름은 넣지 않는다.
// - 화면과 이미지 파일 이름에 "AI로 만든 가상 인물"임을 밝힌다(생성형 AI 표시 취지).
// ============================================================

const IMAGE_URL = "https://api.openai.com/v1/images/generations";
/** 2026-11-30 같은 프롬프트로 1-mini·1.5·2 비교: 1.5가 가장 자연스럽고 호감 가는 사진, 13초(2는 25초) */
export const PARTNER_IMAGE_MODEL = "gpt-image-1.5";
const PARTNER_IMAGE_SIZE = "1024x1536";
const PARTNER_IMAGE_QUALITY = "medium";
const TIMEOUT_MS = 90000;
export const PARTNER_IMAGE_BUCKET = "love-partner-images";

export interface PartnerImageInput {
  /** 상대 성별 (프로필 성별의 반대) */
  gender: "male" | "female";
  /** 상대 나이대 (손님 나이 기준, 10단위) */
  ageDecade: number;
  /** PARTNER_LOOK prompt (영어 키워드) */
  look: string;
}

const ageWords = (decade: number): string =>
  decade >= 50 ? "in their fifties" : `in their ${decade}s`;

export const buildPartnerImagePrompt = ({
  gender,
  ageDecade,
  look,
}: PartnerImageInput): string =>
  [
    `Photorealistic portrait photograph of a fictional Korean ${gender === "female" ? "woman" : "man"} ${ageWords(ageDecade)}.`,
    `Appearance and mood: ${look}.`,
    "Attractive and nicely styled in a natural way, the kind of person you would notice on a first date.",
    "Soft golden daylight, everyday date setting such as a cafe window or a street at dusk with a softly blurred background, upper body, looking gently toward the camera with a slight smile.",
    "Shot on a 50mm lens, shallow depth of field, natural skin texture, warm candid lifestyle photo.",
    "This is an invented person who does not resemble any real or famous person.",
    "No text, no watermark, no logo.",
  ].join(" ");

export const requestPartnerImage = async (
  prompt: string,
  model: string = PARTNER_IMAGE_MODEL
): Promise<Buffer> => {
  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new AIError("OpenAI API 키가 설정되지 않았습니다.", {
      code: "API_KEY_MISSING",
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(IMAGE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        prompt,
        n: 1,
        size: PARTNER_IMAGE_SIZE,
        quality: PARTNER_IMAGE_QUALITY,
        output_format: "jpeg",
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new AIError(
        `운명의 상대 사진 생성에 실패했습니다: ${await response.text()}`,
        { code: "API_REQUEST_FAILED", statusCode: response.status }
      );
    }
    const data = (await response.json()) as {
      data?: { b64_json?: string }[];
    };
    const base64 = data.data?.[0]?.b64_json;
    if (!base64) {
      throw new AIError("운명의 상대 사진 결과가 비어 있습니다.", {
        code: "INVALID_RESPONSE",
      });
    }
    return Buffer.from(base64, "base64");
  } finally {
    clearTimeout(timer);
  }
};

/** 프로필마다 한 장. 같은 프로필을 다시 만들면 덮어쓴다 */
export const uploadPartnerImage = async (
  image: Buffer,
  profileId: string
): Promise<string> => {
  const supabase = createServerClient();
  const path = `${profileId}/ai-virtual-person.jpg`;
  const { error } = await supabase.storage
    .from(PARTNER_IMAGE_BUCKET)
    .upload(path, image, { contentType: "image/jpeg", upsert: true });
  if (error) {
    throw new AIError("운명의 상대 사진 저장에 실패했습니다.", {
      code: "STORAGE_UPLOAD_FAILED",
    });
  }
  const {
    data: { publicUrl },
  } = supabase.storage.from(PARTNER_IMAGE_BUCKET).getPublicUrl(path);
  return `${publicUrl}?v=${Date.now()}`;
};

/** 실패하면 null (사진은 결과 전체를 막지 않는다. 화면은 사진 없이 키워드만 보여 준다) */
export const generatePartnerImage = async (
  input: PartnerImageInput,
  profileId: string
): Promise<string | null> => {
  try {
    const image = await requestPartnerImage(buildPartnerImagePrompt(input));
    return await uploadPartnerImage(image, profileId);
  } catch (error) {
    console.error("운명의 상대 사진 생성 실패:", error);
    return null;
  }
};
