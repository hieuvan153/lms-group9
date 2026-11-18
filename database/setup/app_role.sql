DO $$
DECLARE
    app_user text := current_setting('lms.setup_app_user');
    app_password text := current_setting('lms.setup_app_password');
BEGIN
    IF app_user = current_user OR EXISTS (
        SELECT 1 FROM pg_roles
        WHERE rolname = app_user
          AND (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)
    ) THEN
        RAISE EXCEPTION 'APP_DB_USER must be a separate, unprivileged role';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = app_user) THEN
        EXECUTE format('CREATE ROLE %I', app_user);
    END IF;
    EXECUTE format('ALTER ROLE %I LOGIN PASSWORD %L', app_user, app_password);

    EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), app_user);
    EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', app_user);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', app_user);
    EXECUTE format(
        'REVOKE UPDATE, DELETE ON public.audit_logs, public.enrollment_status_history, '
        'public.material_publication_versions, public.result_item_marks FROM %I', app_user
    );
    EXECUTE format('REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM %I', app_user);
END;
$$;
