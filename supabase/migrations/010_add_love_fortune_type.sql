-- 신규 운세 타입 'love'(연애 운세) 추가
-- 대상 테이블 5개의 fortune_type CHECK 제약에 'love'를 덧붙인다.
-- reviews.fortune_type은 CHECK 제약이 없으므로 다루지 않는다.
--
-- 004처럼 허용 목록을 손으로 다시 적지 않고, 지금 걸려 있는 제약 정의에 'love'만 덧붙인다.
-- 손으로 적은 목록은 원격 DB의 실제 값과 어긋났다: promo_codes에 004 목록에 없는 값이 있어
-- "check constraint promo_codes_fortune_type_check is violated by some row"로 실패했다(2026-11-30).
-- 이 방식은 기존 허용 값을 그대로 두므로 기존 행 때문에 실패하지 않는다.
--
-- - 이미 'love'가 들어 있으면 건너뛴다 (재실행 안전).
-- - 제약이 ARRAY[...] 형식이 아니면 아무것도 바꾸지 않고 오류로 멈춘다.
--
-- 원격 적용은 사용자 승인 필요 (.claude/rules/database-safety.md 준수).
-- 2026-11-30 사용자가 원격에 직접 적용함.

BEGIN;

DO $$
DECLARE
  t text;
  con_name text;
  def text;
  new_def text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fortunes','profile_free_access','promo_codes','promo_code_usages','follow_up_questions']
  LOOP
    SELECT con.conname, pg_get_constraintdef(con.oid)
      INTO con_name, def
    FROM pg_constraint con
    JOIN pg_attribute att
      ON att.attrelid = con.conrelid AND att.attnum = ANY (con.conkey)
    WHERE con.conrelid = format('public.%I', t)::regclass
      AND con.contype = 'c'
      AND att.attname = 'fortune_type';

    IF con_name IS NULL THEN
      RAISE NOTICE '%: fortune_type 제약 없음, 건너뜀', t;
      CONTINUE;
    END IF;

    IF def LIKE '%''love''%' THEN
      RAISE NOTICE '%: 이미 love 포함, 건너뜀', t;
      CONTINUE;
    END IF;

    -- 기존 허용 목록 ARRAY[...] 의 마지막 값 뒤에 'love'를 덧붙인다
    new_def := regexp_replace(
      def,
      '(ARRAY\[[^\]]*)\]',
      '\1, ''love''::character varying]'
    );

    IF new_def = def THEN
      RAISE EXCEPTION '%: 제약 형식을 해석하지 못함: %', t, def;
    END IF;

    EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', t, con_name);
    EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I %s', t, t || '_fortune_type_check', new_def);
    RAISE NOTICE '%: % → %', t, def, new_def;
  END LOOP;
END $$;

COMMIT;
