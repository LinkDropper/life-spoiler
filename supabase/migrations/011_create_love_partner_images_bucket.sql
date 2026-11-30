-- 연애 운세 v2: 운명의 상대 사진(AI 가상 인물) 저장 버킷
-- 서버(service role)만 올리고, 결과 화면·공유 페이지에서 공개 URL로 읽는다.
-- 파일 경로: {profile_id}/ai-virtual-person.jpg (프로필마다 한 장, 다시 만들면 덮어씀)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'love-partner-images',
  'love-partner-images',
  true,
  5242880,
  ARRAY['image/jpeg']
)
ON CONFLICT (id) DO NOTHING;
