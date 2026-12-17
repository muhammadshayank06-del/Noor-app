
DROP POLICY IF EXISTS "ZAMORA messages send"
ON public.messages;

CREATE POLICY "ZAMORA messages send"
ON public.messages
FOR INSERT
TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND (
    (
      public.is_platform_owner()
      AND EXISTS (
        SELECT 1
        FROM public.profiles recipient
        WHERE recipient.id = receiver_id
          AND recipient.institution_id = messages.institution_id
      )
    )
    OR
    (
      institution_id = (
        SELECT p.institution_id
        FROM public.profiles p
        WHERE p.id = auth.uid()
      )
      AND EXISTS (
        SELECT 1
        FROM public.profiles recipient
        WHERE recipient.id = receiver_id
          AND recipient.institution_id = messages.institution_id
      )
    )
  )
);
