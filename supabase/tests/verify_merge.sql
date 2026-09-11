-- Account Recovery Merge Verification Script
-- This script tests the merge_user_accounts function in a controlled environment.
-- WARNING: DO NOT RUN THIS ON PRODUCTION. RUN ON A DEV/STAGING DB ONLY.

DO $$
DECLARE
    v_old_user_id uuid;
    v_new_user_id uuid;
    v_post_count int;
    v_connection_count int;
    v_vouch_count int;
BEGIN
    -- 1. Setup: Create two dummy users
    INSERT INTO public.profiles (id, email, full_name) 
    VALUES (gen_random_uuid(), 'old_user@test.com', 'Old User') 
    RETURNING id INTO v_old_user_id;
    
    INSERT INTO public.profiles (id, email, full_name) 
    VALUES (gen_random_uuid(), 'new_user@test.com', 'New User') 
    RETURNING id INTO v_new_user_id;

    -- 2. Setup: Give old user some data
    INSERT INTO public.posts (author_id, content) VALUES (v_old_user_id, 'Old Post 1'), (v_old_user_id, 'Old Post 2');
    INSERT INTO public.comments (user_id, post_id, content) 
    SELECT v_old_user_id, id, 'Old Comment' FROM public.posts WHERE author_id = v_old_user_id LIMIT 1;
    
    -- Create connections (Old <-> Other)
    INSERT INTO public.connections (user_id, connected_user_id) VALUES (v_old_user_id, v_new_user_id); -- Connection between the two to be merged
    
    -- Create vouches
    INSERT INTO public.vouches (user_id, vouched_user_id) VALUES (v_old_user_id, v_new_user_id);
    INSERT INTO public.vouches (user_id, vouched_user_id) VALUES (v_new_user_id, v_old_user_id);

    -- Record initial state of the NEW user
    SELECT count(*) INTO v_post_count FROM public.posts WHERE author_id = v_new_user_id;
    RAISE NOTICE 'Initial posts for new user: %', v_post_count;

    -- 3. Execution: Merge
    PERFORM public.merge_user_accounts(v_old_user_id, v_new_user_id);

    -- 4. Verification
    -- Verify posts moved
    SELECT count(*) INTO v_post_count FROM public.posts WHERE author_id = v_new_user_id;
    IF v_post_count != 2 THEN
        RAISE EXCEPTION 'Post merge failed: Expected 2 posts, got %', v_post_count;
    END IF;

    -- Verify old profile deleted
    IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_old_user_id) THEN
        RAISE EXCEPTION 'Profile merge failed: Old profile still exists';
    END IF;

    -- Verify old OAuth account link deleted
    -- Note: authjs_accounts might be managed by Prisma, but we explicitly delete it in the function
    IF EXISTS (SELECT 1 FROM public.authjs_accounts WHERE user_id = v_old_user_id) THEN
        RAISE EXCEPTION 'OAuth merge failed: Old account link still exists';
    END IF;

    RAISE NOTICE 'Merge verification successful!';
END $$;
