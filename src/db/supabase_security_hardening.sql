-- ============================================================================
-- Shop Assist — Supabase Production Security & Row Level Security (RLS) Hardening
-- Run this script once in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Revoke anonymous (unauthenticated) access from all private customer tables
REVOKE ALL ON TABLE public.grocery_list FROM anon;
REVOKE ALL ON TABLE public.family_groups FROM anon;
REVOKE ALL ON TABLE public.family_members FROM anon;
REVOKE ALL ON TABLE public.family_invitations FROM anon;
REVOKE ALL ON TABLE public.shared_grocery_lists FROM anon;
REVOKE ALL ON TABLE public.shared_list_items FROM anon;
REVOKE ALL ON TABLE public.notifications FROM anon;
REVOKE ALL ON TABLE public.list_activity_log FROM anon;
REVOKE ALL ON TABLE public.profiles FROM anon;

DO $$
BEGIN
  IF to_regclass('public.receipts') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON TABLE public.receipts FROM anon';
  END IF;
END $$;

-- 2. Ensure Row Level Security (RLS) is enabled on EVERY customer table
ALTER TABLE IF EXISTS public.grocery_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.shared_grocery_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.shared_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.list_activity_log ENABLE ROW LEVEL SECURITY;

-- 3. Lock down grocery_list (remove any old "Allow all operations for now" or demo UUID backdoor)
DROP POLICY IF EXISTS "Allow all operations for now" ON public.grocery_list;
DROP POLICY IF EXISTS grocery_list_select_policy ON public.grocery_list;
DROP POLICY IF EXISTS grocery_list_insert_policy ON public.grocery_list;
DROP POLICY IF EXISTS grocery_list_update_policy ON public.grocery_list;
DROP POLICY IF EXISTS grocery_list_delete_policy ON public.grocery_list;

CREATE POLICY grocery_list_select_policy ON public.grocery_list
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY grocery_list_insert_policy ON public.grocery_list
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY grocery_list_update_policy ON public.grocery_list
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY grocery_list_delete_policy ON public.grocery_list
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 4. Lock down receipts (if table exists)
DO $$
BEGIN
  IF to_regclass('public.receipts') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users manage own receipts" ON public.receipts';
    EXECUTE '
      CREATE POLICY "Users manage own receipts" ON public.receipts
        FOR ALL TO authenticated
        USING (auth.uid() = user_id)
        WITH CHECK (auth.uid() = user_id)
    ';
  END IF;
END $$;

-- 5. Lock down profiles (only authenticated users can see own profile or shared-family members)
DROP POLICY IF EXISTS "Users can view any profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own or family profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

CREATE POLICY "Users can view own or family profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1
      FROM public.family_members fm_self
      JOIN public.family_members fm_other ON fm_self.family_id = fm_other.family_id
      WHERE fm_self.user_id = auth.uid()
        AND fm_other.user_id = profiles.id
    )
  );

CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 6. Helper function (SECURITY DEFINER) to check family membership without recursive RLS issues
CREATE OR REPLACE FUNCTION public.is_family_member(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_members
    WHERE family_id = p_family_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_family_admin(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.family_members
    WHERE family_id = p_family_id AND user_id = auth.uid() AND role = 'admin'
  );
$$;

-- 7. Lock down family_groups (replace USING (true) with strict member/creator scope)
DROP POLICY IF EXISTS "Anyone can view family groups" ON public.family_groups;
DROP POLICY IF EXISTS "Users can view their family groups" ON public.family_groups;
DROP POLICY IF EXISTS "Users can create family groups" ON public.family_groups;
DROP POLICY IF EXISTS "Creators can update family groups" ON public.family_groups;
DROP POLICY IF EXISTS "Admins can update family groups" ON public.family_groups;
DROP POLICY IF EXISTS "Creators can delete family groups" ON public.family_groups;
DROP POLICY IF EXISTS "Admins can delete family groups" ON public.family_groups;

CREATE POLICY "Users can view their family groups" ON public.family_groups
  FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR public.is_family_member(id));

CREATE POLICY "Users can create family groups" ON public.family_groups
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Admins can update family groups" ON public.family_groups
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid() OR public.is_family_admin(id))
  WITH CHECK (created_by = auth.uid() OR public.is_family_admin(id));

CREATE POLICY "Admins can delete family groups" ON public.family_groups
  FOR DELETE TO authenticated
  USING (created_by = auth.uid() OR public.is_family_admin(id));

-- 8. Lock down family_members (replace USING (true) and block self-role-escalation)
DROP POLICY IF EXISTS "Anyone can view family members" ON public.family_members;
DROP POLICY IF EXISTS "Users can view family members" ON public.family_members;
DROP POLICY IF EXISTS "Creators can insert family members" ON public.family_members;
DROP POLICY IF EXISTS "Users can insert family members" ON public.family_members;
DROP POLICY IF EXISTS "Users manage their own membership" ON public.family_members;
DROP POLICY IF EXISTS "Users can update family members" ON public.family_members;
DROP POLICY IF EXISTS "Users can leave groups" ON public.family_members;
DROP POLICY IF EXISTS "Users can delete family members" ON public.family_members;
DROP POLICY IF EXISTS "Creators can manage members" ON public.family_members;
DROP POLICY IF EXISTS "Admins can manage family members" ON public.family_members;

CREATE POLICY "Users can view family members" ON public.family_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_family_member(family_id));

-- Only group creator/admin can add members, OR an invited user accepting a valid pending invitation
CREATE POLICY "Controlled insert into family members" ON public.family_members
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.family_groups fg
      WHERE fg.id = family_id AND fg.created_by = auth.uid()
    )
    OR public.is_family_admin(family_id)
    OR (
      user_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.family_invitations fi
        WHERE fi.family_id = family_members.family_id
          AND lower(fi.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
          AND fi.status = 'pending'
          AND fi.expires_at > NOW()
          AND fi.role = family_members.role
      )
    )
  );

-- Only family admins can change roles (prevents viewer -> admin self-escalation!)
CREATE POLICY "Admins can update family members" ON public.family_members
  FOR UPDATE TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

-- Users can leave a family on their own, or admins can remove members
CREATE POLICY "Admins or self can delete family members" ON public.family_members
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_family_admin(family_id));

-- 9. Lock down family_invitations (previously had NO RLS at all!)
DROP POLICY IF EXISTS "Invitees and family members can view invitations" ON public.family_invitations;
DROP POLICY IF EXISTS "Admins can create invitations" ON public.family_invitations;
DROP POLICY IF EXISTS "Invitees can respond to invitations" ON public.family_invitations;
DROP POLICY IF EXISTS "Admins can delete invitations" ON public.family_invitations;

CREATE POLICY "Invitees and family members can view invitations" ON public.family_invitations
  FOR SELECT TO authenticated
  USING (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    OR public.is_family_member(family_id)
  );

CREATE POLICY "Admins can create invitations" ON public.family_invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    invited_by = auth.uid()
    AND public.is_family_admin(family_id)
  );

CREATE POLICY "Invitees can respond to invitations" ON public.family_invitations
  FOR UPDATE TO authenticated
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  WITH CHECK (
    lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    AND status IN ('accepted', 'rejected')
  );

CREATE POLICY "Admins can delete invitations" ON public.family_invitations
  FOR DELETE TO authenticated
  USING (public.is_family_admin(family_id));

-- 10. Lock down notifications
DROP POLICY IF EXISTS "Users can view their notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete their notifications" ON public.notifications;

CREATE POLICY "Users can view their notifications" ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update their notifications" ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their notifications" ON public.notifications
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());
