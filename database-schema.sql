--
-- PostgreSQL database dump
--

-- Dumped from database version 16.9
-- Dumped by pg_dump version 16.9

-- Started on 2026-11-28 20:37:26

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 246 (class 1259 OID 60405)
-- Name: alertas; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.alertas (
    id_alerta uuid DEFAULT gen_random_uuid() NOT NULL,
    id_expediente uuid NOT NULL,
    tipo character varying(50) NOT NULL,
    mensaje text NOT NULL,
    resuelta boolean DEFAULT false NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.alertas OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 60098)
-- Name: auditoria; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.auditoria (
    id_auditoria uuid DEFAULT gen_random_uuid() NOT NULL,
    id_usuario uuid,
    accion character varying(100) NOT NULL,
    recurso character varying(150),
    resultado character varying(20) NOT NULL,
    ip character varying(45) NOT NULL,
    detalle text,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT auditoria_resultado_check CHECK (((resultado)::text = ANY ((ARRAY['EXITO'::character varying, 'FALLO'::character varying])::text[])))
);


ALTER TABLE public.auditoria OWNER TO postgres;

--
-- TOC entry 217 (class 1259 OID 60004)
-- Name: cache; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cache (
    key character varying(255) NOT NULL,
    value text NOT NULL,
    expiration integer NOT NULL
);


ALTER TABLE public.cache OWNER TO postgres;

--
-- TOC entry 218 (class 1259 OID 60012)
-- Name: cache_locks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cache_locks (
    key character varying(255) NOT NULL,
    owner character varying(255) NOT NULL,
    expiration integer NOT NULL
);


ALTER TABLE public.cache_locks OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 60200)
-- Name: carrera_gestion; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.carrera_gestion (
    id_carrera_gestion uuid DEFAULT gen_random_uuid() NOT NULL,
    id_carrera uuid NOT NULL,
    id_gestion uuid NOT NULL,
    activa boolean DEFAULT true NOT NULL
);


ALTER TABLE public.carrera_gestion OWNER TO postgres;

--
-- TOC entry 230 (class 1259 OID 60141)
-- Name: carreras; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.carreras (
    id_carrera uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre character varying(150) NOT NULL,
    codigo character varying(20) NOT NULL,
    plan character varying(20) DEFAULT ''::character varying NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.carreras OWNER TO postgres;

--
-- TOC entry 240 (class 1259 OID 60313)
-- Name: conceptos_pago; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.conceptos_pago (
    id_concepto uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre character varying(100) NOT NULL,
    monto numeric(10,2) NOT NULL,
    activo boolean DEFAULT true NOT NULL
);


ALTER TABLE public.conceptos_pago OWNER TO postgres;

--
-- TOC entry 242 (class 1259 OID 60336)
-- Name: detalle_orden_pago; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.detalle_orden_pago (
    id_detalle uuid DEFAULT gen_random_uuid() NOT NULL,
    id_orden_pago uuid NOT NULL,
    id_concepto uuid NOT NULL,
    monto numeric(10,2) NOT NULL
);


ALTER TABLE public.detalle_orden_pago OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 60286)
-- Name: documentos_recibidos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.documentos_recibidos (
    id_documento uuid DEFAULT gen_random_uuid() NOT NULL,
    id_expediente uuid NOT NULL,
    id_requisito uuid NOT NULL,
    archivo_digital character varying(255),
    recibido_fisico boolean DEFAULT false NOT NULL,
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    observacion text,
    id_usuario_valida uuid,
    fecha_validacion timestamp(0) without time zone,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT documentos_recibidos_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'VALIDADO'::character varying, 'OBSERVADO'::character varying])::text[])))
);


ALTER TABLE public.documentos_recibidos OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 60230)
-- Name: expedientes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.expedientes (
    id_expediente uuid DEFAULT gen_random_uuid() NOT NULL,
    id_postulante uuid NOT NULL,
    id_carrera uuid NOT NULL,
    id_gestion uuid NOT NULL,
    id_tipo_tramite uuid NOT NULL,
    codigo_expediente character varying(30) NOT NULL,
    codigo_preregistro character varying(30),
    origen character varying(15) NOT NULL,
    estado character varying(30) NOT NULL,
    fecha_registro timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    id_usuario_cierre uuid,
    fecha_cierre timestamp(0) without time zone,
    CONSTRAINT expedientes_estado_check CHECK (((estado)::text = ANY ((ARRAY['PRE_REGISTRADO'::character varying, 'OBSERVADO'::character varying, 'APROBADO'::character varying, 'LISTO_REGISTRO'::character varying])::text[]))),
    CONSTRAINT expedientes_origen_check CHECK (((origen)::text = ANY ((ARRAY['WEB'::character varying, 'VENTANILLA'::character varying])::text[])))
);


ALTER TABLE public.expedientes OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 60038)
-- Name: failed_jobs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.failed_jobs (
    id bigint NOT NULL,
    uuid character varying(255) NOT NULL,
    connection text NOT NULL,
    queue text NOT NULL,
    payload text NOT NULL,
    exception text NOT NULL,
    failed_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.failed_jobs OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 60037)
-- Name: failed_jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.failed_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.failed_jobs_id_seq OWNER TO postgres;

--
-- TOC entry 5161 (class 0 OID 0)
-- Dependencies: 222
-- Name: failed_jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.failed_jobs_id_seq OWNED BY public.failed_jobs.id;


--
-- TOC entry 238 (class 1259 OID 60268)
-- Name: formularios; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.formularios (
    id_formulario uuid DEFAULT gen_random_uuid() NOT NULL,
    id_expediente uuid NOT NULL,
    datos_json jsonb,
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    observacion text,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT formularios_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'APROBADO'::character varying, 'OBSERVADO'::character varying])::text[])))
);


ALTER TABLE public.formularios OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 60153)
-- Name: gestiones; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.gestiones (
    id_gestion uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre character varying(50) NOT NULL,
    fecha_inicio date,
    fecha_fin date,
    activa boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.gestiones OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 60030)
-- Name: job_batches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.job_batches (
    id character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    total_jobs integer NOT NULL,
    pending_jobs integer NOT NULL,
    failed_jobs integer NOT NULL,
    failed_job_ids text NOT NULL,
    options text,
    cancelled_at integer,
    created_at integer NOT NULL,
    finished_at integer
);


ALTER TABLE public.job_batches OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 60021)
-- Name: jobs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.jobs (
    id bigint NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    attempts smallint NOT NULL,
    reserved_at integer,
    available_at integer NOT NULL,
    created_at integer NOT NULL
);


ALTER TABLE public.jobs OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 60020)
-- Name: jobs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.jobs_id_seq OWNER TO postgres;

--
-- TOC entry 5162 (class 0 OID 0)
-- Dependencies: 219
-- Name: jobs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.jobs_id_seq OWNED BY public.jobs.id;


--
-- TOC entry 216 (class 1259 OID 59998)
-- Name: migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.migrations (
    id integer NOT NULL,
    migration character varying(255) NOT NULL,
    batch integer NOT NULL
);


ALTER TABLE public.migrations OWNER TO postgres;

--
-- TOC entry 215 (class 1259 OID 59997)
-- Name: migrations_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.migrations_id_seq OWNER TO postgres;

--
-- TOC entry 5163 (class 0 OID 0)
-- Dependencies: 215
-- Name: migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.migrations_id_seq OWNED BY public.migrations.id;


--
-- TOC entry 241 (class 1259 OID 60320)
-- Name: ordenes_pago; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ordenes_pago (
    id_orden_pago uuid DEFAULT gen_random_uuid() NOT NULL,
    id_expediente uuid NOT NULL,
    numero_orden character varying(30) NOT NULL,
    monto_total numeric(10,2) NOT NULL,
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ordenes_pago_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'PAGADA'::character varying, 'ANULADA'::character varying])::text[])))
);


ALTER TABLE public.ordenes_pago OWNER TO postgres;

--
-- TOC entry 248 (class 1259 OID 60421)
-- Name: personal_access_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.personal_access_tokens (
    id bigint NOT NULL,
    tokenable_type character varying(255) NOT NULL,
    tokenable_id uuid NOT NULL,
    name text NOT NULL,
    token character varying(64) NOT NULL,
    abilities text,
    last_used_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);


ALTER TABLE public.personal_access_tokens OWNER TO postgres;

--
-- TOC entry 247 (class 1259 OID 60420)
-- Name: personal_access_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.personal_access_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.personal_access_tokens_id_seq OWNER TO postgres;

--
-- TOC entry 5164 (class 0 OID 0)
-- Dependencies: 247
-- Name: personal_access_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.personal_access_tokens_id_seq OWNED BY public.personal_access_tokens.id;


--
-- TOC entry 236 (class 1259 OID 60219)
-- Name: postulantes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.postulantes (
    id_postulante uuid DEFAULT gen_random_uuid() NOT NULL,
    ci character varying(20) NOT NULL,
    nombres character varying(100) NOT NULL,
    apellidos character varying(100) NOT NULL,
    email character varying(150),
    telefono character varying(20),
    colegio_procedencia character varying(150),
    apellido_paterno character varying(80),
    apellido_materno character varying(80),
    tipo_documento character varying(20),
    expedicion_ci character varying(10),
    pais_emision character varying(80),
    codigo_pais character varying(15),
    pais_nacimiento character varying(80),
    fecha_nacimiento date,
    sexo character varying(20),
    estado_civil character varying(20),
    nacionalidad character varying(60),
    dpto_nacimiento character varying(80),
    cod_dpto_nacimiento character varying(15),
    provincia_nacimiento character varying(80),
    cod_prov_nacimiento character varying(15),
    grupo_sanguineo character varying(10),
    factor_sanguineo character varying(10),
    zona character varying(100),
    avenida character varying(100),
    barrio character varying(100),
    calle character varying(100),
    numero_domicilio character varying(30),
    direccion_actual character varying(255),
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS apellido_paterno VARCHAR(80) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS apellido_materno VARCHAR(80) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS tipo_documento VARCHAR(20) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS expedicion_ci VARCHAR(10) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS pais_emision VARCHAR(80) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS codigo_pais VARCHAR(15) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS pais_nacimiento VARCHAR(80) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS fecha_nacimiento DATE NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS sexo VARCHAR(20) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS estado_civil VARCHAR(20) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS nacionalidad VARCHAR(60) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS dpto_nacimiento VARCHAR(80) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS cod_dpto_nacimiento VARCHAR(15) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS provincia_nacimiento VARCHAR(80) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS cod_prov_nacimiento VARCHAR(15) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS grupo_sanguineo VARCHAR(10) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS factor_sanguineo VARCHAR(10) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS zona VARCHAR(100) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS avenida VARCHAR(100) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS barrio VARCHAR(100) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS calle VARCHAR(100) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS numero_domicilio VARCHAR(30) NULL;
ALTER TABLE public.postulantes ADD COLUMN IF NOT EXISTS direccion_actual VARCHAR(255) NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postulantes_tipo_documento_check') THEN
        ALTER TABLE public.postulantes ADD CONSTRAINT postulantes_tipo_documento_check
            CHECK (tipo_documento IS NULL OR tipo_documento IN ('NACIONAL', 'EXTRANJERO'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postulantes_sexo_check') THEN
        ALTER TABLE public.postulantes ADD CONSTRAINT postulantes_sexo_check
            CHECK (sexo IS NULL OR sexo IN ('MASCULINO', 'FEMENINO'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postulantes_estado_civil_check') THEN
        ALTER TABLE public.postulantes ADD CONSTRAINT postulantes_estado_civil_check
            CHECK (estado_civil IS NULL OR estado_civil IN ('SOLTERO', 'CASADO', 'VIUDO', 'DIVORCIADO'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postulantes_grupo_sanguineo_check') THEN
        ALTER TABLE public.postulantes ADD CONSTRAINT postulantes_grupo_sanguineo_check
            CHECK (grupo_sanguineo IS NULL OR grupo_sanguineo IN ('A', 'B', 'O', 'AB'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postulantes_factor_sanguineo_check') THEN
        ALTER TABLE public.postulantes ADD CONSTRAINT postulantes_factor_sanguineo_check
            CHECK (factor_sanguineo IS NULL OR factor_sanguineo IN ('POS', 'NEG'));
    END IF;
END $$;


ALTER TABLE public.postulantes OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 60113)
-- Name: preferencias_usuario; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.preferencias_usuario (
    id_preferencia uuid DEFAULT gen_random_uuid() NOT NULL,
    id_usuario uuid NOT NULL,
    tema character varying(30) DEFAULT 'Institucional'::character varying NOT NULL,
    modo character varying(10) DEFAULT 'DIA'::character varying NOT NULL,
    tamano_fuente character varying(10) DEFAULT 'MEDIO'::character varying NOT NULL,
    alto_contraste boolean DEFAULT false NOT NULL,
    updated_at timestamp(0) without time zone,
    CONSTRAINT preferencias_usuario_modo_check CHECK (((modo)::text = ANY ((ARRAY['DIA'::character varying, 'NOCHE'::character varying])::text[]))),
    CONSTRAINT preferencias_usuario_tamano_fuente_check CHECK (((tamano_fuente)::text = ANY ((ARRAY['PEQUEÑO'::character varying, 'MEDIO'::character varying, 'GRANDE'::character varying])::text[]))),
    CONSTRAINT preferencias_usuario_tema_check CHECK (((tema)::text = ANY ((ARRAY['Aspirante'::character varying, 'Administrativo'::character varying, 'Institucional'::character varying])::text[])))
);


ALTER TABLE public.preferencias_usuario OWNER TO postgres;

--
-- TOC entry 245 (class 1259 OID 60389)
-- Name: prestamos_expediente; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.prestamos_expediente (
    id_prestamo uuid DEFAULT gen_random_uuid() NOT NULL,
    id_expediente uuid NOT NULL,
    prestado_a character varying(150) NOT NULL,
    motivo text,
    fecha_prestamo timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_devolucion timestamp(0) without time zone,
    estado character varying(20) DEFAULT 'PRESTADO'::character varying NOT NULL,
    CONSTRAINT prestamos_expediente_estado_check CHECK (((estado)::text = ANY ((ARRAY['PRESTADO'::character varying, 'DEVUELTO'::character varying])::text[])))
);


ALTER TABLE public.prestamos_expediente OWNER TO postgres;

--
-- TOC entry 243 (class 1259 OID 60352)
-- Name: recibos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.recibos (
    id_recibo uuid DEFAULT gen_random_uuid() NOT NULL,
    id_orden_pago uuid NOT NULL,
    numero_recibo character varying(30) NOT NULL,
    fecha_recibo date NOT NULL,
    monto numeric(10,2) NOT NULL,
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    id_usuario_valida uuid,
    fecha_validacion timestamp(0) without time zone,
    CONSTRAINT recibos_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'VALIDADO'::character varying, 'OBSERVADO'::character varying])::text[])))
);


ALTER TABLE public.recibos OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 60171)
-- Name: requisitos; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.requisitos (
    id_requisito uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre character varying(150) NOT NULL,
    descripcion text,
    obligatorio boolean DEFAULT true NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.requisitos OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 60049)
-- Name: roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.roles (
    id_rol uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre character varying(50) NOT NULL,
    descripcion text,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.roles OWNER TO postgres;

--
-- TOC entry 232 (class 1259 OID 60161)
-- Name: tipos_tramite; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tipos_tramite (
    id_tipo_tramite uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre character varying(100) NOT NULL,
    descripcion text,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.tipos_tramite OWNER TO postgres;

--
-- TOC entry 234 (class 1259 OID 60182)
-- Name: tramite_requisito; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tramite_requisito (
    id_tramite_requisito uuid DEFAULT gen_random_uuid() NOT NULL,
    id_tipo_tramite uuid NOT NULL,
    id_requisito uuid NOT NULL
);


ALTER TABLE public.tramite_requisito OWNER TO postgres;

--
-- TOC entry 244 (class 1259 OID 60374)
-- Name: ubicaciones_archivo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ubicaciones_archivo (
    id_ubicacion uuid DEFAULT gen_random_uuid() NOT NULL,
    id_expediente uuid NOT NULL,
    gabinete character varying(20),
    cajon character varying(20),
    posicion character varying(20),
    estado character varying(20) DEFAULT 'EN_ARCHIVO'::character varying NOT NULL,
    updated_at timestamp(0) without time zone,
    CONSTRAINT ubicaciones_archivo_estado_check CHECK (((estado)::text = ANY ((ARRAY['EN_ARCHIVO'::character varying, 'PRESTADO'::character varying])::text[])))
);


ALTER TABLE public.ubicaciones_archivo OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 60079)
-- Name: usuario_rol; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.usuario_rol (
    id_usuario_rol uuid DEFAULT gen_random_uuid() NOT NULL,
    id_usuario uuid NOT NULL,
    id_rol uuid NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.usuario_rol OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 60060)
-- Name: usuarios; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.usuarios (
    id_usuario uuid DEFAULT gen_random_uuid() NOT NULL,
    id_rol uuid NOT NULL,
    nombres character varying(100) NOT NULL,
    apellidos character varying(100) NOT NULL,
    ci character varying(20) NOT NULL,
    email character varying(150) NOT NULL,
    telefono character varying(20),
    password_hash character varying(255) NOT NULL,
    foto_perfil character varying(255),
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(0) without time zone
);

ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS telefono VARCHAR(20) NULL;

ALTER TABLE public.usuarios OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 60133)
-- Name: visitas; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.visitas (
    id_visita uuid DEFAULT gen_random_uuid() NOT NULL,
    pagina character varying(255) NOT NULL,
    ip character varying(45),
    fecha date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.visitas OWNER TO postgres;

--
-- TOC entry 4809 (class 2604 OID 60041)
-- Name: failed_jobs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.failed_jobs ALTER COLUMN id SET DEFAULT nextval('public.failed_jobs_id_seq'::regclass);


--
-- TOC entry 4808 (class 2604 OID 60024)
-- Name: jobs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.jobs ALTER COLUMN id SET DEFAULT nextval('public.jobs_id_seq'::regclass);


--
-- TOC entry 4807 (class 2604 OID 60001)
-- Name: migrations id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.migrations ALTER COLUMN id SET DEFAULT nextval('public.migrations_id_seq'::regclass);


--
-- TOC entry 4871 (class 2604 OID 60424)
-- Name: personal_access_tokens id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_access_tokens ALTER COLUMN id SET DEFAULT nextval('public.personal_access_tokens_id_seq'::regclass);


--
-- TOC entry 4980 (class 2606 OID 60419)
-- Name: alertas alertas_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alertas
    ADD CONSTRAINT alertas_pkey PRIMARY KEY (id_alerta);


--
-- TOC entry 4916 (class 2606 OID 60111)
-- Name: auditoria auditoria_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auditoria
    ADD CONSTRAINT auditoria_pkey PRIMARY KEY (id_auditoria);


--
-- TOC entry 4891 (class 2606 OID 60018)
-- Name: cache_locks cache_locks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cache_locks
    ADD CONSTRAINT cache_locks_pkey PRIMARY KEY (key);


--
-- TOC entry 4888 (class 2606 OID 60010)
-- Name: cache cache_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cache
    ADD CONSTRAINT cache_pkey PRIMARY KEY (key);


--
-- TOC entry 4940 (class 2606 OID 60216)
-- Name: carrera_gestion carrera_gestion_id_carrera_id_gestion_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.carrera_gestion
    ADD CONSTRAINT carrera_gestion_id_carrera_id_gestion_unique UNIQUE (id_carrera, id_gestion);


--
-- TOC entry 4942 (class 2606 OID 60218)
-- Name: carrera_gestion carrera_gestion_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.carrera_gestion
    ADD CONSTRAINT carrera_gestion_pkey PRIMARY KEY (id_carrera_gestion);


--
-- Name: carreras carreras_codigo_plan_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.carreras
    ADD CONSTRAINT carreras_codigo_plan_unique UNIQUE (codigo, plan);


--
-- TOC entry 4926 (class 2606 OID 60150)
-- Name: carreras carreras_nombre_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.carreras
    ADD CONSTRAINT carreras_nombre_unique UNIQUE (nombre);


--
-- TOC entry 4928 (class 2606 OID 60148)
-- Name: carreras carreras_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.carreras
    ADD CONSTRAINT carreras_pkey PRIMARY KEY (id_carrera);


--
-- TOC entry 4960 (class 2606 OID 60319)
-- Name: conceptos_pago conceptos_pago_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.conceptos_pago
    ADD CONSTRAINT conceptos_pago_pkey PRIMARY KEY (id_concepto);


--
-- TOC entry 4966 (class 2606 OID 60351)
-- Name: detalle_orden_pago detalle_orden_pago_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_orden_pago
    ADD CONSTRAINT detalle_orden_pago_pkey PRIMARY KEY (id_detalle);


--
-- TOC entry 4958 (class 2606 OID 60311)
-- Name: documentos_recibidos documentos_recibidos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.documentos_recibidos
    ADD CONSTRAINT documentos_recibidos_pkey PRIMARY KEY (id_documento);


--
-- TOC entry 4948 (class 2606 OID 60263)
-- Name: expedientes expedientes_codigo_expediente_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_codigo_expediente_unique UNIQUE (codigo_expediente);


--
-- TOC entry 4950 (class 2606 OID 60265)
-- Name: expedientes expedientes_codigo_preregistro_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_codigo_preregistro_unique UNIQUE (codigo_preregistro);


--
-- TOC entry 4952 (class 2606 OID 60261)
-- Name: expedientes expedientes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_pkey PRIMARY KEY (id_expediente);


--
-- TOC entry 4898 (class 2606 OID 60046)
-- Name: failed_jobs failed_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_pkey PRIMARY KEY (id);


--
-- TOC entry 4900 (class 2606 OID 60048)
-- Name: failed_jobs failed_jobs_uuid_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_uuid_unique UNIQUE (uuid);


--
-- TOC entry 4954 (class 2606 OID 60284)
-- Name: formularios formularios_id_expediente_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.formularios
    ADD CONSTRAINT formularios_id_expediente_unique UNIQUE (id_expediente);


--
-- TOC entry 4956 (class 2606 OID 60282)
-- Name: formularios formularios_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.formularios
    ADD CONSTRAINT formularios_pkey PRIMARY KEY (id_formulario);


--
-- TOC entry 4930 (class 2606 OID 60160)
-- Name: gestiones gestiones_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.gestiones
    ADD CONSTRAINT gestiones_pkey PRIMARY KEY (id_gestion);


--
-- TOC entry 4896 (class 2606 OID 60036)
-- Name: job_batches job_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.job_batches
    ADD CONSTRAINT job_batches_pkey PRIMARY KEY (id);


--
-- TOC entry 4893 (class 2606 OID 60028)
-- Name: jobs jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);


--
-- TOC entry 4885 (class 2606 OID 60003)
-- Name: migrations migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.migrations
    ADD CONSTRAINT migrations_pkey PRIMARY KEY (id);


--
-- TOC entry 4962 (class 2606 OID 60334)
-- Name: ordenes_pago ordenes_pago_numero_orden_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordenes_pago
    ADD CONSTRAINT ordenes_pago_numero_orden_unique UNIQUE (numero_orden);


--
-- TOC entry 4964 (class 2606 OID 60332)
-- Name: ordenes_pago ordenes_pago_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordenes_pago
    ADD CONSTRAINT ordenes_pago_pkey PRIMARY KEY (id_orden_pago);


--
-- TOC entry 4983 (class 2606 OID 60428)
-- Name: personal_access_tokens personal_access_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_pkey PRIMARY KEY (id);


--
-- TOC entry 4985 (class 2606 OID 60431)
-- Name: personal_access_tokens personal_access_tokens_token_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_token_unique UNIQUE (token);


--
-- TOC entry 4944 (class 2606 OID 60229)
-- Name: postulantes postulantes_ci_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.postulantes
    ADD CONSTRAINT postulantes_ci_unique UNIQUE (ci);


--
-- TOC entry 4946 (class 2606 OID 60227)
-- Name: postulantes postulantes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.postulantes
    ADD CONSTRAINT postulantes_pkey PRIMARY KEY (id_postulante);


--
-- TOC entry 4918 (class 2606 OID 60129)
-- Name: preferencias_usuario preferencias_usuario_id_usuario_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.preferencias_usuario
    ADD CONSTRAINT preferencias_usuario_id_usuario_unique UNIQUE (id_usuario);


--
-- TOC entry 4920 (class 2606 OID 60127)
-- Name: preferencias_usuario preferencias_usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.preferencias_usuario
    ADD CONSTRAINT preferencias_usuario_pkey PRIMARY KEY (id_preferencia);


--
-- TOC entry 4978 (class 2606 OID 60403)
-- Name: prestamos_expediente prestamos_expediente_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prestamos_expediente
    ADD CONSTRAINT prestamos_expediente_pkey PRIMARY KEY (id_prestamo);


--
-- TOC entry 4968 (class 2606 OID 60370)
-- Name: recibos recibos_id_orden_pago_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recibos
    ADD CONSTRAINT recibos_id_orden_pago_unique UNIQUE (id_orden_pago);


--
-- TOC entry 4970 (class 2606 OID 60372)
-- Name: recibos recibos_numero_recibo_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recibos
    ADD CONSTRAINT recibos_numero_recibo_unique UNIQUE (numero_recibo);


--
-- TOC entry 4972 (class 2606 OID 60368)
-- Name: recibos recibos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recibos
    ADD CONSTRAINT recibos_pkey PRIMARY KEY (id_recibo);


--
-- TOC entry 4934 (class 2606 OID 60181)
-- Name: requisitos requisitos_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.requisitos
    ADD CONSTRAINT requisitos_pkey PRIMARY KEY (id_requisito);


--
-- TOC entry 4902 (class 2606 OID 60059)
-- Name: roles roles_nombre_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_nombre_unique UNIQUE (nombre);


--
-- TOC entry 4904 (class 2606 OID 60057)
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id_rol);


--
-- TOC entry 4932 (class 2606 OID 60170)
-- Name: tipos_tramite tipos_tramite_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tipos_tramite
    ADD CONSTRAINT tipos_tramite_pkey PRIMARY KEY (id_tipo_tramite);


--
-- TOC entry 4936 (class 2606 OID 60197)
-- Name: tramite_requisito tramite_requisito_id_tipo_tramite_id_requisito_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tramite_requisito
    ADD CONSTRAINT tramite_requisito_id_tipo_tramite_id_requisito_unique UNIQUE (id_tipo_tramite, id_requisito);


--
-- TOC entry 4938 (class 2606 OID 60199)
-- Name: tramite_requisito tramite_requisito_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tramite_requisito
    ADD CONSTRAINT tramite_requisito_pkey PRIMARY KEY (id_tramite_requisito);


--
-- TOC entry 4974 (class 2606 OID 60387)
-- Name: ubicaciones_archivo ubicaciones_archivo_id_expediente_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ubicaciones_archivo
    ADD CONSTRAINT ubicaciones_archivo_id_expediente_unique UNIQUE (id_expediente);


--
-- TOC entry 4976 (class 2606 OID 60385)
-- Name: ubicaciones_archivo ubicaciones_archivo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ubicaciones_archivo
    ADD CONSTRAINT ubicaciones_archivo_pkey PRIMARY KEY (id_ubicacion);


--
-- TOC entry 4912 (class 2606 OID 60095)
-- Name: usuario_rol usuario_rol_id_usuario_id_rol_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario_rol
    ADD CONSTRAINT usuario_rol_id_usuario_id_rol_unique UNIQUE (id_usuario, id_rol);


--
-- TOC entry 4914 (class 2606 OID 60097)
-- Name: usuario_rol usuario_rol_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario_rol
    ADD CONSTRAINT usuario_rol_pkey PRIMARY KEY (id_usuario_rol);


--
-- TOC entry 4906 (class 2606 OID 60076)
-- Name: usuarios usuarios_ci_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_ci_unique UNIQUE (ci);


--
-- TOC entry 4908 (class 2606 OID 60078)
-- Name: usuarios usuarios_email_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_email_unique UNIQUE (email);


--
-- TOC entry 4910 (class 2606 OID 60074)
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id_usuario);


--
-- TOC entry 4922 (class 2606 OID 60140)
-- Name: visitas visitas_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.visitas
    ADD CONSTRAINT visitas_pkey PRIMARY KEY (id_visita);


--
-- TOC entry 4886 (class 1259 OID 60011)
-- Name: cache_expiration_index; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX cache_expiration_index ON public.cache USING btree (expiration);


--
-- TOC entry 4889 (class 1259 OID 60019)
-- Name: cache_locks_expiration_index; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX cache_locks_expiration_index ON public.cache_locks USING btree (expiration);


--
-- TOC entry 4894 (class 1259 OID 60029)
-- Name: jobs_queue_index; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX jobs_queue_index ON public.jobs USING btree (queue);


--
-- TOC entry 4981 (class 1259 OID 60432)
-- Name: personal_access_tokens_expires_at_index; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX personal_access_tokens_expires_at_index ON public.personal_access_tokens USING btree (expires_at);


--
-- TOC entry 4986 (class 1259 OID 60429)
-- Name: personal_access_tokens_tokenable_type_tokenable_id_index; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX personal_access_tokens_tokenable_type_tokenable_id_index ON public.personal_access_tokens USING btree (tokenable_type, tokenable_id);


--
-- TOC entry 5012 (class 2606 OID 60413)
-- Name: alertas alertas_id_expediente_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alertas
    ADD CONSTRAINT alertas_id_expediente_foreign FOREIGN KEY (id_expediente) REFERENCES public.expedientes(id_expediente) ON DELETE CASCADE;


--
-- TOC entry 4990 (class 2606 OID 60105)
-- Name: auditoria auditoria_id_usuario_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auditoria
    ADD CONSTRAINT auditoria_id_usuario_foreign FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- TOC entry 4994 (class 2606 OID 60205)
-- Name: carrera_gestion carrera_gestion_id_carrera_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.carrera_gestion
    ADD CONSTRAINT carrera_gestion_id_carrera_foreign FOREIGN KEY (id_carrera) REFERENCES public.carreras(id_carrera) ON DELETE CASCADE;


--
-- TOC entry 4995 (class 2606 OID 60210)
-- Name: carrera_gestion carrera_gestion_id_gestion_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.carrera_gestion
    ADD CONSTRAINT carrera_gestion_id_gestion_foreign FOREIGN KEY (id_gestion) REFERENCES public.gestiones(id_gestion) ON DELETE CASCADE;


--
-- TOC entry 5006 (class 2606 OID 60345)
-- Name: detalle_orden_pago detalle_orden_pago_id_concepto_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_orden_pago
    ADD CONSTRAINT detalle_orden_pago_id_concepto_foreign FOREIGN KEY (id_concepto) REFERENCES public.conceptos_pago(id_concepto) ON DELETE RESTRICT;


--
-- TOC entry 5007 (class 2606 OID 60340)
-- Name: detalle_orden_pago detalle_orden_pago_id_orden_pago_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_orden_pago
    ADD CONSTRAINT detalle_orden_pago_id_orden_pago_foreign FOREIGN KEY (id_orden_pago) REFERENCES public.ordenes_pago(id_orden_pago) ON DELETE CASCADE;


--
-- TOC entry 5002 (class 2606 OID 60295)
-- Name: documentos_recibidos documentos_recibidos_id_expediente_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.documentos_recibidos
    ADD CONSTRAINT documentos_recibidos_id_expediente_foreign FOREIGN KEY (id_expediente) REFERENCES public.expedientes(id_expediente) ON DELETE CASCADE;


--
-- TOC entry 5003 (class 2606 OID 60300)
-- Name: documentos_recibidos documentos_recibidos_id_requisito_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.documentos_recibidos
    ADD CONSTRAINT documentos_recibidos_id_requisito_foreign FOREIGN KEY (id_requisito) REFERENCES public.requisitos(id_requisito) ON DELETE RESTRICT;


--
-- TOC entry 5004 (class 2606 OID 60305)
-- Name: documentos_recibidos documentos_recibidos_id_usuario_valida_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.documentos_recibidos
    ADD CONSTRAINT documentos_recibidos_id_usuario_valida_foreign FOREIGN KEY (id_usuario_valida) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- TOC entry 4996 (class 2606 OID 60240)
-- Name: expedientes expedientes_id_carrera_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_id_carrera_foreign FOREIGN KEY (id_carrera) REFERENCES public.carreras(id_carrera) ON DELETE RESTRICT;


--
-- TOC entry 4997 (class 2606 OID 60245)
-- Name: expedientes expedientes_id_gestion_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_id_gestion_foreign FOREIGN KEY (id_gestion) REFERENCES public.gestiones(id_gestion) ON DELETE RESTRICT;


--
-- TOC entry 4998 (class 2606 OID 60235)
-- Name: expedientes expedientes_id_postulante_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_id_postulante_foreign FOREIGN KEY (id_postulante) REFERENCES public.postulantes(id_postulante) ON DELETE RESTRICT;


--
-- TOC entry 4999 (class 2606 OID 60250)
-- Name: expedientes expedientes_id_tipo_tramite_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_id_tipo_tramite_foreign FOREIGN KEY (id_tipo_tramite) REFERENCES public.tipos_tramite(id_tipo_tramite) ON DELETE RESTRICT;


--
-- TOC entry 5000 (class 2606 OID 60255)
-- Name: expedientes expedientes_id_usuario_cierre_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expedientes
    ADD CONSTRAINT expedientes_id_usuario_cierre_foreign FOREIGN KEY (id_usuario_cierre) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- TOC entry 5001 (class 2606 OID 60276)
-- Name: formularios formularios_id_expediente_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.formularios
    ADD CONSTRAINT formularios_id_expediente_foreign FOREIGN KEY (id_expediente) REFERENCES public.expedientes(id_expediente) ON DELETE CASCADE;


--
-- TOC entry 5005 (class 2606 OID 60326)
-- Name: ordenes_pago ordenes_pago_id_expediente_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ordenes_pago
    ADD CONSTRAINT ordenes_pago_id_expediente_foreign FOREIGN KEY (id_expediente) REFERENCES public.expedientes(id_expediente) ON DELETE RESTRICT;


--
-- TOC entry 4991 (class 2606 OID 60121)
-- Name: preferencias_usuario preferencias_usuario_id_usuario_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.preferencias_usuario
    ADD CONSTRAINT preferencias_usuario_id_usuario_foreign FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- TOC entry 5011 (class 2606 OID 60397)
-- Name: prestamos_expediente prestamos_expediente_id_expediente_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.prestamos_expediente
    ADD CONSTRAINT prestamos_expediente_id_expediente_foreign FOREIGN KEY (id_expediente) REFERENCES public.expedientes(id_expediente) ON DELETE CASCADE;


--
-- TOC entry 5008 (class 2606 OID 60357)
-- Name: recibos recibos_id_orden_pago_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recibos
    ADD CONSTRAINT recibos_id_orden_pago_foreign FOREIGN KEY (id_orden_pago) REFERENCES public.ordenes_pago(id_orden_pago) ON DELETE RESTRICT;


--
-- TOC entry 5009 (class 2606 OID 60362)
-- Name: recibos recibos_id_usuario_valida_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.recibos
    ADD CONSTRAINT recibos_id_usuario_valida_foreign FOREIGN KEY (id_usuario_valida) REFERENCES public.usuarios(id_usuario) ON DELETE SET NULL;


--
-- TOC entry 4992 (class 2606 OID 60191)
-- Name: tramite_requisito tramite_requisito_id_requisito_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tramite_requisito
    ADD CONSTRAINT tramite_requisito_id_requisito_foreign FOREIGN KEY (id_requisito) REFERENCES public.requisitos(id_requisito) ON DELETE CASCADE;


--
-- TOC entry 4993 (class 2606 OID 60186)
-- Name: tramite_requisito tramite_requisito_id_tipo_tramite_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tramite_requisito
    ADD CONSTRAINT tramite_requisito_id_tipo_tramite_foreign FOREIGN KEY (id_tipo_tramite) REFERENCES public.tipos_tramite(id_tipo_tramite) ON DELETE CASCADE;


--
-- TOC entry 5010 (class 2606 OID 60379)
-- Name: ubicaciones_archivo ubicaciones_archivo_id_expediente_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ubicaciones_archivo
    ADD CONSTRAINT ubicaciones_archivo_id_expediente_foreign FOREIGN KEY (id_expediente) REFERENCES public.expedientes(id_expediente) ON DELETE CASCADE;


--
-- TOC entry 4988 (class 2606 OID 60089)
-- Name: usuario_rol usuario_rol_id_rol_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario_rol
    ADD CONSTRAINT usuario_rol_id_rol_foreign FOREIGN KEY (id_rol) REFERENCES public.roles(id_rol) ON DELETE CASCADE;


--
-- TOC entry 4989 (class 2606 OID 60084)
-- Name: usuario_rol usuario_rol_id_usuario_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario_rol
    ADD CONSTRAINT usuario_rol_id_usuario_foreign FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE;


--
-- TOC entry 4987 (class 2606 OID 60068)
-- Name: usuarios usuarios_id_rol_foreign; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_id_rol_foreign FOREIGN KEY (id_rol) REFERENCES public.roles(id_rol) ON DELETE RESTRICT;


-- Completed on 2026-11-28 20:37:27

--
-- PostgreSQL database dump complete
--

