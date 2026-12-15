// src/semillas/servicios.js
// Semilla Maestra Enriquecida de Servicios, Talleres & Ajustes Globales (ES/EN · SEO Clínico · Compatible N idiomas)

import { negocioSemilla } from './negocio.js';

export const AJUSTES_SERVICIOS_SEED = negocioSemilla.serviciosAjustes;

export const SERVICIOS_UI = {
  chipsIconos: {
    duracion: 'fa-regular fa-clock',
    enfoque: 'fa-solid fa-brain',
    modalidad: 'fa-solid fa-video',
    publico: 'fa-solid fa-users'
  },
  pasoIconos: ['fa-comments', 'fa-magnifying-glass-chart', 'fa-toolbox', 'fa-seedling']
};

export const serviciosSemilla = [
  {
    id: 'psicoterapia-individual',
    servicioId: '50001',
    servicioIds: { es: '50001', en: '50002' },
    slug: 'psicoterapia-individual',
    servicioLang: 'srv_psicoterapia-individual',
    tipo: 'psicologia',
    orden: 1,
    pin: true,
    estado: 'publicado',
    precioPEN: 85,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-star',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/servicios/psicoterapia-individual.webp',
    galeria: [
      { src: '/imgwii/servicios/psicoterapia-individual.webp', alt: 'Sesión de psicoterapia individual presencial en Consultorio América Perú' },
      { src: '/imgwii/terapia-online-laptop.webp', alt: 'Psicoterapia individual online por Google Meet desde cualquier ciudad o país' },
      { src: '/imgwii/consultorio-interior.webp', alt: 'Consultorio privado cálido y confidencial en Villa El Salvador, Lima' },
      { src: '/imgwii/psicologa-sofia-consulta.webp', alt: 'Atención psicológica cálida y confidencial en Consultorio América Perú' }
    ],
    horarios: ['09:00', '10:30', '12:00', '15:00', '16:30', '18:00', '19:30'],
    paquetes: [
      { id: 'sesion-1', label: { es: '1 Sesión Individual (50 min)', en: '1 Individual Session (50 min)' }, sesiones: 1, precioPEN: 85 }
    ],
    nombre: { es: 'Psicoterapia Individual', en: 'Individual Psychotherapy' },
    tituloLargo: {
      es: 'Psicoterapia Individual TCC & ACT en Lima y Online: Ansiedad, Estrés y Bienestar',
      en: 'Individual CBT & ACT Psychotherapy in Lima & Online: Anxiety, Stress & Wellness'
    },
    descripcion: {
      es: 'Abordaje empático y científico para ansiedad, estrés crónico, depresión, autoestima, regulación emocional y duelo. Presencial en Villa El Salvador u online por Google Meet.',
      en: 'Evidence-based empathetic therapy for anxiety, chronic stress, depression, self-esteem, emotional regulation, and grief. In-person in Lima or online via Google Meet.'
    },
    duracion: { es: '45 - 60 min', en: '45 - 60 mins' },
    enfoque: { es: 'Cognitivo Conductual / ACT', en: 'Cognitive Behavioral / ACT' },
    publico: { es: 'Adolescentes y Adultos', en: 'Teens and Adults' },
    modalidad: { es: 'Presencial y Online', en: 'In-Person & Online' },
    badge: { es: 'Más Solicitado', en: 'Most Requested' },
    badgeIzq: { es: 'Presencial & Meet', en: 'In-Person & Meet' },
    badgeDer: { es: 'C.Ps.P. 49425', en: 'Licensed C.Ps.P.' },
    garantias: {
      es: [
        'Espacio seguro, cálido y 100% confidencial bajo secreto profesional',
        'Herramientas prácticas TCC y ACT aplicables desde las primeras sesiones',
        'Plan terapéutico personalizado según tus metas y ritmo emocional',
        'Modalidad presencial en Lima Sur u online encriptada vía Google Meet'
      ],
      en: [
        'Safe, warm, and 100% confidential clinical environment',
        'Practical CBT and ACT tools applicable from your earliest sessions',
        'Personalized treatment roadmap aligned with your emotional goals',
        'In-person clinic in Lima or encrypted online sessions via Google Meet'
      ]
    },
    sobreExperiencia: {
      es: [
        'La psicoterapia individual está diseñada para acompañarte cuando los ataques de ansiedad, el agotamiento laboral, el insomnio, la tristeza persistente o la inseguridad empiezan a limitar tu tranquilidad diaria, tus relaciones o tu desempeño académico y profesional.',
        'Integramos la Terapia Cognitivo-Conductual (TCC) y la Terapia de Aceptación y Compromiso (ACT), combinando escucha clínica libre de juicios con técnicas concretas para identificar pensamientos intrusivos, regular el sistema nervioso, sanar heridas de apego o duelo y construir límites saludables.',
        'Desde la primera entrevista estructuramos objetivos medibles junto a nuestro equipo clínico, acompañando con rigor y cercanía a adolescentes, universitarios y adultos.',
        'Puedes elegir sesiones presenciales en nuestra sede de Villa El Salvador (Lima) o conectarte por Google Meet desde cualquier distrito de Lima, provincias del Perú o el extranjero con total privacidad y continuidad.'
      ],
      en: [
        'Individual psychotherapy supports you when persistent anxiety, burnout, insomnia, low mood, grief, or self-doubt begin interfering with your peace of mind, relationships, or daily goals.',
        'We integrate Cognitive Behavioral Therapy (CBT) and Acceptance and Commitment Therapy (ACT), pairing compassionate clinical listening with concrete tools to reframe unhelpful thought loops, regulate stress responses, and build healthy boundaries.',
        'From day one, our clinical team collaborates with you to define clear, measurable goals at a pace that respects your history.',
        'Available both in-person at our Villa El Salvador clinic in Lima and via private Google Meet sessions worldwide.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Paso 01', hora: 'Sesión 1', titulo: 'Acogida y Motivo de Consulta', desc: 'Escuchamos sin juicios lo que atraviesas hoy, aliviamos la urgencia emocional inicial y aclaramos expectativas.' },
        { fase: 'Paso 02', hora: 'Evaluación', titulo: 'Mapa Emocional y Objetivos Clínicos', desc: 'Identificamos detonantes, creencias limitantes y patrones de respuesta para definir metas claras de tratamiento.' },
        { fase: 'Paso 03', hora: 'Intervención', titulo: 'Herramientas Prácticas TCC y ACT', desc: 'Entrenamos regulación fisiológica, reestructuración cognitiva, asertividad, duelo saludable y toma de decisiones.' },
        { fase: 'Paso 04', hora: 'Seguimiento', titulo: 'Consolidación y Autonomía Emocional', desc: 'Evaluamos avances reales, espaciamos controles preventivos y fortalecemos tu autonomía para sostener el bienestar.' }
      ],
      en: [
        { fase: 'Step 01', hora: 'Session 1', titulo: 'Warm Intake & Presenting Concerns', desc: 'Non-judgmental listening to understand what you are facing and ease immediate distress.' },
        { fase: 'Step 02', hora: 'Assessment', titulo: 'Emotional Mapping & Goals', desc: 'Identify triggers, thought loops, and coping patterns to establish measurable therapy objectives.' },
        { fase: 'Step 03', hora: 'Intervention', titulo: 'CBT & ACT Applied Strategies', desc: 'Practice emotional regulation, cognitive reframing, assertive boundaries, and mindful action.' },
        { fase: 'Step 04', hora: 'Follow-up', titulo: 'Relapse Prevention & Autonomy', desc: 'Consolidate progress and build lasting self-regulation skills for everyday life.' }
      ]
    },
    noIncluye: {
      es: [
        'Prescripción o ajuste de medicación psiquiátrica (si se requiere apoyo médico, coordinamos interconsulta).',
        'Certificados médico-legales o informes periciales judiciales externos (requieren evaluación diagnóstica específica).'
      ],
      en: [
        'Psychiatric medication prescribing (medical referrals coordinated when clinically indicated).',
        'External legal or forensic court reports (handled separately under diagnostic assessment).'
      ]
    },
    faqs: {
      es: [
        { q: '¿Qué diferencia hay entre la sesión presencial en Lima y la terapia online por Google Meet?', a: 'Ambas mantienen exactamente la misma duración (45 a 60 minutos), ética profesional y eficacia clínica TCC/ACT. En modalidad virtual te enviamos un enlace privado de Google Meet al confirmar tu cita.' },
        { q: '¿Con qué frecuencia se recomiendan las sesiones de psicoterapia?', a: 'Al inicio solemos recomendar frecuencia semanal para estabilizar síntomas y ganar herramientas; conforme mejoras, pasamos a sesiones quincenales de seguimiento según tu ritmo personal.' },
        { q: '¿Necesito prepararme o llenar formularios largos antes de mi primera consulta?', a: 'No necesitas preparar nada formal. Solo estar en un ambiente tranquilo y privado; tu psicóloga guiará la conversación desde el primer minuto.' },
        { q: '¿Puedo reprogramar mi cita si surge un imprevisto laboral o familiar?', a: 'Sí, las reprogramaciones son sin costo adicional avisando con al menos 24 horas de anticipación vía WhatsApp.' }
      ],
      en: [
        { q: 'Is online psychotherapy via Google Meet just as effective as in-person care?', a: 'Yes. Clinical research shows equivalent outcomes for CBT and ACT online, keeping the exact same 45-60 minute structure and privacy.' },
        { q: 'How often should I attend therapy sessions?', a: 'Weekly sessions are recommended initially to build momentum, gradually spacing to biweekly check-ins at your own pace.' },
        { q: 'Do I need to prepare anything before my first session?', a: 'Just find a quiet private space if attending online; our psychologist guides the intake comfortably.' },
        { q: 'Can I reschedule an appointment if something comes up?', a: 'Yes, free rescheduling is included when requested at least 24 hours in advance via WhatsApp.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Psicoterapia Individual Lima y Online | Consultorio América Peru',
        descripcion: 'Psicóloga en Lima y atención online para ansiedad, estrés, tristeza o autoestima. Espacio cálido, seguro y confidencial pensado para tu bienestar. ¡Agenda hoy!',
        keywords: 'psicoterapia individual lima, psicologo ansiedad lima, terapia online peru, psicologo depresion estres, psicologa en lima, consultorio america peru'
      },
      en: {
        titulo: 'Individual Therapy in Lima & Online | Consultorio América Peru',
        descripcion: 'Psychologist in Lima and online care for anxiety, stress, sadness, or self-esteem. Enjoy a warm, safe, confidential space focused on your real emotional calm.',
        keywords: 'individual therapy lima, anxiety psychologist peru, online therapy lima, english therapist peru, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'psicoterapia-pareja',
    servicioId: '50003',
    servicioIds: { es: '50003', en: '50004' },
    slug: 'psicoterapia-pareja',
    servicioLang: 'srv_psicoterapia-pareja',
    tipo: 'psicologia',
    orden: 2,
    pin: true,
    estado: 'publicado',
    precioPEN: 100,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-heart',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/servicios/psicoterapia-pareja.webp',
    galeria: [
      { src: '/imgwii/servicios/psicoterapia-pareja.webp', alt: 'Sesión de terapia de pareja presencial en Consultorio América Perú' },
      { src: '/imgwii/pareja-dialogo.webp', alt: 'Comunicación asertiva y escucha activa en psicoterapia de pareja' },
      { src: '/imgwii/pareja-terapia.webp', alt: 'Mediación emocional para acuerdos y confianza de pareja' },
      { src: '/imgwii/terapia-pareja.webp', alt: 'Atención de pareja presencial en Lima y online por Google Meet' }
    ],
    horarios: ['10:30', '15:00', '16:30', '18:00', '19:30', '20:30'],
    paquetes: [
      { id: 'sesion-1', label: { es: '1 Sesión de Pareja (60 min)', en: '1 Couples Session (60 min)' }, sesiones: 1, precioPEN: 100 }
    ],
    nombre: { es: 'Psicoterapia de Pareja', en: 'Couples Psychotherapy' },
    tituloLargo: {
      es: 'Terapia de Pareja en Lima y Online: Comunicación, Acuerdos y Reconstrucción del Vínculo',
      en: 'Couples Psychotherapy in Lima & Online: Communication, Trust & Healthy Bonds'
    },
    descripcion: {
      es: 'Mediación neutral y sistémica para desactivar discusiones repetitivas, sanar heridas afectivas, reconstruir confianza y fortalecer acuerdos reales en la relación.',
      en: 'Neutral systemic counseling to stop recurring conflict loops, heal relational wounds, rebuild trust, and strengthen shared agreements.'
    },
    duracion: { es: '60 min', en: '60 mins' },
    enfoque: { es: 'Sistémico y Humanista', en: 'Systemic & Humanistic' },
    publico: { es: 'Parejas y Vínculos Afectivos', en: 'Couples & Relationships' },
    modalidad: { es: 'Presencial y Online', en: 'In-Person & Online' },
    badge: { es: 'Recomendado', en: 'Recommended' },
    badgeIzq: { es: 'Sesión Conjunta 60m', en: '60m Joint Session' },
    badgeDer: { es: 'Mediación Neutral', en: 'Neutral Mediation' },
    garantias: {
      es: [
        'Ambiente imparcial sin juicios ni alianzas unilaterales',
        'Técnicas concretas para dialogar sin gritos ni silencios punitivos',
        'Ejercicios relacionales guiados entre sesiones',
        'Horario extendido hasta las 20:30 hrs presencial u online'
      ],
      en: [
        'Impartial, judgment-free clinical mediation for both partners',
        'Structured dialogue tools to avoid defensive escalations',
        'Guided relational exercises to practice between sessions',
        'Evening availability up to 20:30 in-person or via Google Meet'
      ]
    },
    sobreExperiencia: {
      es: [
        'Todas las parejas atraviesan etapas de desgaste, malentendidos acumulados, sobrecarga doméstica, distancia afectiva, celos o crisis tras rupturas de confianza. Esperar a que el vínculo se siga enfriando suele cronificar el resentimiento.',
        'Desde un enfoque sistémico relacional y humanista, ayudamos a ambos integrantes a ver el patrón interactivo que hoy los atrapa —dejando atrás la búsqueda de culpables— para aprender a expresar necesidades afectivas de manera segura y comprensible.',
        'Abordamos conflictos de convivencia, crianza compartida, límites con familias de origen, intimidad emocional y reparación tras crisis difíciles o infidelidades, respetando siempre las decisiones conscientes de la pareja.',
        'Las sesiones de 60 minutos están disponibles en modalidad presencial en Villa El Salvador (Lima) o por videollamada conjunta en Google Meet incluso si ambos se encuentran temporalmente en ciudades distintas.'
      ],
      en: [
        'Recurring arguments, emotional distance, parenting disagreements, or broken trust do not have to be navigated alone. Couples therapy creates a balanced space where both voices matter equally.',
        'Using systemic and emotion-focused frameworks, we help partners spot the negative cycles between them and shift toward safe, constructive communication.',
        'We work through cohabitation friction, extended-family boundaries, intimacy challenges, and post-crisis repair with structured tools rather than endless debating.',
        'Sessions run 60 minutes with evening slots up to 20:30 in Lima or via joint Google Meet video room from anywhere.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Paso 01', hora: 'Sesión 1', titulo: 'Entrevista Relacional Conjunta', desc: 'Conocemos la historia de la pareja, sus fortalezas actuales y lo que cada uno desea transformar.' },
        { fase: 'Paso 02', hora: 'Diagnóstico', titulo: 'Mapeo del Ciclo de Conflicto', desc: 'Identificamos detonantes, defensas automáticas y necesidades emocionales no escuchadas.' },
        { fase: 'Paso 03', hora: 'Herramientas', titulo: 'Diálogo Seguro y Acuerdos Reales', desc: 'Entrenamos escucha empática, pedidos claros, reparación tras discusiones y acuerdos de convivencia.' },
        { fase: 'Paso 04', hora: 'Consolidación', titulo: 'Cuidado Preventivo del Vínculo', desc: 'Construimos rituales de conexión y herramientas de mantenimiento para prevenir recaídas relacionales.' }
      ],
      en: [
        { fase: 'Step 01', hora: 'Session 1', titulo: 'Joint Relational Intake', desc: 'Explore relationship history, existing strengths, and shared goals.' },
        { fase: 'Step 02', hora: 'Mapping', titulo: 'Spotting Interaction Cycles', desc: 'Uncover conflict triggers, defensive patterns, and unspoken attachment needs.' },
        { fase: 'Step 03', hora: 'Tools', titulo: 'Safe Dialogue & Agreements', desc: 'Practice constructive communication, active listening, and actionable household agreements.' },
        { fase: 'Step 04', hora: 'Maintenance', titulo: 'Strengthening Long-Term Connection', desc: 'Establish emotional rituals and tools for future challenges.' }
      ]
    },
    noIncluye: {
      es: [
        'Mediación legal de divorcio o tenencia patrimonial (competencia exclusiva legal).',
        'Intervención cuando exista violencia física activa sin protocolo previo de seguridad.'
      ],
      en: [
        'Legal divorce arbitration or asset/custody legal representation.',
        'Joint couples sessions where active physical violence requires individual safety support first.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Qué pasa si solo uno de los dos está convencido de ir a terapia de pareja?', a: 'Es muy habitual que uno tome la iniciativa primero. En la primera sesión ofrecemos neutralidad absoluta para que ambos se sientan escuchados sin señalamientos ni juicios.' },
        { q: '¿Todas las sesiones son con ambos presentes o también hay individuales?', a: 'La mayoría de sesiones son conjuntas (60 min); si clínicamente hace falta profundizar una entrevista breve individual de evaluación, se acuerda de manera transparente con ambos.' },
        { q: '¿Podemos hacer terapia de pareja online si uno viaja o vive fuera de Lima?', a: 'Sí, enviamos el mismo enlace seguro de Google Meet para que ambos se conecten desde el mismo espacio o desde dispositivos separados.' }
      ],
      en: [
        { q: 'What if one partner feels hesitant about starting therapy?', a: 'It is very common. Our impartial approach ensures neither partner feels blamed, helping both open up safely from session one.' },
        { q: 'Can we attend online if we are currently in different cities?', a: 'Yes, Google Meet allows both partners to join comfortably from the same room or separate locations.' },
        { q: 'How long are couples therapy sessions?', a: 'Each couples session lasts 60 minutes, either in person in Lima or online via Google Meet.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Terapia de Pareja en Lima y Online | Consultorio América Peru',
        descripcion: 'Psicóloga para parejas en Lima y atención online. Mejora la comunicación, supera discusiones y recupera la confianza en tu relación con guía cercana y práctica.',
        keywords: 'terapia de pareja lima, psicologo de parejas online, problemas de pareja lima, consejeria parejas peru, consultorio america peru'
      },
      en: {
        titulo: 'Couples Therapy in Lima and Online | Consultorio América Peru',
        descripcion: 'Couples psychologist in Lima and online sessions. Improve daily communication, stop painful fights, and rebuild deep mutual trust with practical warm guidance.',
        keywords: 'couples therapy lima, marriage counseling peru, online couples therapist, relationship help lima, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'psicoterapia-familiar',
    servicioId: '50005',
    servicioIds: { es: '50005', en: '50006' },
    slug: 'psicoterapia-familiar',
    servicioLang: 'srv_psicoterapia-familiar',
    tipo: 'psicologia',
    orden: 3,
    pin: false,
    estado: 'publicado',
    precioPEN: 100,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-house-heart',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/servicios/psicoterapia-familiar.webp',
    galeria: [
      { src: '/imgwii/servicios/psicoterapia-familiar.webp', alt: 'Psicoterapia familiar sistémica con padres e hijos en Lima' },
      { src: '/imgwii/sala-espera.webp', alt: 'Sala acogedora para familias en Consultorio América Perú' },
      { src: '/imgwii/consultorio-interior.webp', alt: 'Ambiente espacioso y seguro para sesiones familiares' }
    ],
    horarios: ['09:00', '10:30', '15:00', '16:30', '18:00'],
    paquetes: [
      { id: 'sesion-1', label: { es: '1 Sesión Familiar (60 min)', en: '1 Family Session (60 min)' }, sesiones: 1, precioPEN: 100 }
    ],
    nombre: { es: 'Psicoterapia Familiar Sistémica', en: 'Systemic Family Psychotherapy' },
    tituloLargo: {
      es: 'Terapia Familiar Sistémica en Lima y Online: Convivencia, Crianza y Límites Saludables',
      en: 'Systemic Family Therapy in Lima & Online: Parenting & Household Harmony'
    },
    descripcion: {
      es: 'Acompañamiento clínico sistémico para padres, hijos y cuidadores ante discusiones en casa, crianza respetuosa, cambios escolares, duelos o etapas adolescentes difíciles.',
      en: 'Systemic family therapy helping parents, teens, and children restore respectful communication, clear boundaries, and household harmony.'
    },
    duracion: { es: '60 min', en: '60 mins' },
    enfoque: { es: 'Sistémico Estructural', en: 'Structural Systemic' },
    publico: { es: 'Familias, Padres e Hijos', en: 'Families, Parents & Youth' },
    modalidad: { es: 'Presencial y Online', en: 'In-Person & Online' },
    badge: { es: 'Familiar', en: 'Family Focus' },
    badgeIzq: { es: 'Padres e Hijos', en: 'Parents & Youth' },
    badgeDer: { es: 'Enfoque Sistémico', en: 'Systemic Care' },
    garantias: {
      es: [
        'Intervención inclusiva donde cada generación es escuchada con respeto',
        'Pautas prácticas de crianza firme y afectuosa sin gritos ni culpas',
        'Estrategias claras ante cambios familiares (separaciones, duelos o mudanzas)',
        'Atención presencial en consultorio familiar amplio u online vía Google Meet'
      ],
      en: [
        'Inclusive sessions where every family member has a respectful voice',
        'Practical calm parenting guidelines without yelling or guilt',
        'Support through major family transitions, adolescence, or loss',
        'Spacious in-person clinic or joint online family sessions'
      ]
    },
    sobreExperiencia: {
      es: [
        'Cuando la convivencia en casa se vuelve tensa —discusiones frecuentes con hijos adolescentes, desacuerdos entre padres sobre normas, celos entre hermanos o distanciamiento afectivo— toda la dinámica familiar se resiente.',
        'La Terapia Familiar Sistémica observa a la familia como un sistema interconectado: ayudamos a padres y cuidadores a alinear su liderazgo afectivo, establecer normas claras sin autoritarismo y abrir canales reales de diálogo con sus hijos.',
        'También acompañamos procesos delicados como adaptación a divorcios, familias ensambladas, duelos familiares o el impacto de dificultades escolares en la paz del hogar.',
        'Trabajamos en sesiones de 60 minutos combinando dinámicas participativas presenciales en Villa El Salvador (Lima) o videollamadas familiares organizadas por subgrupos según objetivos.'
      ],
      en: [
        'When household routines break down into constant conflict, teenage distance, sibling rivalry, or inconsistent parenting rules, everyone feels exhausted.',
        'Systemic Family Psychotherapy empowers parents to align on respectful boundaries while giving children and teens a safe space to feel heard without confrontation.',
        'We also guide families navigating separation, blended households, bereavement, or behavioral stress affecting daily home life.',
        '60-minute sessions are available in-person in Lima or online via Google Meet.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Paso 01', hora: 'Sesión 1', titulo: 'Entrevista Familiar e Historia', desc: 'Evaluamos la estructura del hogar, normas vigentes, rutinas y preocupaciones de cada integrante.' },
        { fase: 'Paso 02', hora: 'Diagnóstico', titulo: 'Dinámicas y Roles Familiares', desc: 'Identificamos alianzas, jerarquías difusas y brechas de comunicación entre adultos e hijos.' },
        { fase: 'Paso 03', hora: 'Intervención', titulo: 'Acuerdos de Convivencia y Crianza', desc: 'Diseñamos rutinas claras, escucha activa entre padres e hijos y resolución pacífica de conflictos.' },
        { fase: 'Paso 04', hora: 'Seguimiento', titulo: 'Autonomía y Armonía del Hogar', desc: 'Revisamos avances prácticos en casa y consolidamos herramientas sostenibles en el tiempo.' }
      ],
      en: [
        { fase: 'Step 01', hora: 'Session 1', titulo: 'Family Assessment', desc: 'Map household routines, strengths, and each member’s perspective.' },
        { fase: 'Step 02', hora: 'Analysis', titulo: 'Communication Roles', desc: 'Spot inconsistent rules, generational gaps, and unspoken stressors.' },
        { fase: 'Step 03', hora: 'Practice', titulo: 'Household Agreements', desc: 'Build practical rules, respectful listening, and calm conflict tools.' },
        { fase: 'Step 04', hora: 'Follow-up', titulo: 'Sustained Harmony', desc: 'Monitor progress at home and reinforce positive family habits.' }
      ]
    },
    noIncluye: {
      es: [
        'Peritajes psicológicos de tenencia o régimen de visitas para procesos judiciales.',
        'Psicoterapia individual profunda continua de cada miembro (se coordina por separado si se requiere).'
      ],
      en: [
        'Forensic child custody evaluations for legal proceedings.',
        'Long-term separate individual therapy for each family member.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Deben asistir todos los miembros de la familia desde la primera sesión?', a: 'Depende del motivo de consulta. Muchas veces iniciamos con ambos padres o con padres e hijos clave, y luego alternamos sesiones familiares conjuntas y por subsistemas.' },
        { q: '¿Sirve si mi hijo adolescente se niega a hablar o está muy irritable?', a: 'Sí. Trabajamos sin forzar interrogatorios; el encuadre sistémico alivia la presión sobre el adolescente y mejora la forma en que los padres se acercan a él.' },
        { q: '¿Podemos hacer las sesiones familiares de manera online?', a: 'Sí, funciona muy bien por Google Meet reuniendo a todos en la sala o desde dispositivos distintos si algún familiar vive lejos.' }
      ],
      en: [
        { q: 'Does every family member have to attend the first session?', a: 'Not necessarily; we often start with parents or key household members and schedule full-family meetings as indicated.' },
        { q: 'Will it help if my teenager refuses to open up?', a: 'Yes. Systemic sessions remove blame from the teen and focus on improving parent-teen dialogue naturally.' },
        { q: 'Are online family sessions effective?', a: 'Yes, everyone can connect from home together or individually via one private Google Meet room.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Terapia Familiar en Lima y Online | Consultorio América Peru',
        descripcion: 'Apoyo psicológico para familias en Lima y atención online. Mejora la convivencia en casa, pon límites sanos y fortalece el diálogo con tus hijos hoy mismo.',
        keywords: 'terapia familiar lima, psicologo familiar peru, peleas en casa familia, psicologo adolescentes lima, consultorio america peru'
      },
      en: {
        titulo: 'Family Therapy in Lima and Online | Consultorio América Peru',
        descripcion: 'Family psychologist in Lima and online care. Improve harmony at home, set healthy limits gently, and build better daily connection with your kids and teens.',
        keywords: 'family therapy lima, family counseling peru, teen behavior help lima, parent support peru, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'terapia-infantil-conducta',
    servicioId: '50007',
    servicioIds: { es: '50007', en: '50008' },
    slug: 'terapia-infantil-conducta',
    servicioLang: 'srv_terapia-infantil-conducta',
    tipo: 'psicologia',
    orden: 4,
    pin: false,
    estado: 'publicado',
    precioPEN: 85,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-child-reaching',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/servicios/terapia-infantil.webp',
    galeria: [
      { src: '/imgwii/servicios/terapia-infantil.webp', alt: 'Terapia infantil lúdica y modificación de conducta en Lima' },
      { src: '/imgwii/consultorio-interior.webp', alt: 'Consultorio adaptado con materiales didácticos para niños' },
      { src: '/imgwii/psicologa-terapia.webp', alt: 'Terapia del juego infantil para regulación emocional en Lima' }
    ],
    horarios: ['09:00', '10:30', '15:00', '16:30', '18:00'],
    paquetes: [
      { id: 'sesion-1', label: { es: '1 Sesión Infantil (45 min + Pautas)', en: '1 Child Session (45 min + Coaching)' }, sesiones: 1, precioPEN: 85 }
    ],
    nombre: { es: 'Terapia Infantil y Modificación de Conducta', en: 'Child Therapy & Behavior Modification' },
    tituloLargo: {
      es: 'Psicología Infantil y Terapia de Conducta en Villa El Salvador, Lima: Rabietas, Miedos y Límites',
      en: 'Child Behavioral Therapy in Lima: Tantrums, Fears & Emotional Self-Regulation'
    },
    descripcion: {
      es: 'Terapia del juego y técnicas conductuales basadas en evidencia para rabietas, impulsividad, miedos nocturnos, timidez y adaptación escolar, con guía continua a padres.',
      en: 'Play therapy and evidence-based behavioral strategies for tantrums, impulsivity, childhood fears, and school adjustment, with active parent coaching.'
    },
    duracion: { es: '45 min', en: '45 mins' },
    enfoque: { es: 'Conductual & Terapia del Juego', en: 'Behavioral & Play Therapy' },
    publico: { es: 'Niños de 3 a 12 años', en: 'Children aged 3 to 12' },
    modalidad: { es: 'Presencial Sede Sur y Online', en: 'In-Person Clinic & Online' },
    badge: { es: 'Especializado', en: 'Specialized' },
    badgeIzq: { es: '3 a 12 años', en: 'Ages 3 - 12' },
    badgeDer: { es: 'Guía a Padres', en: 'Parent Coaching' },
    garantias: {
      es: [
        'Metodología lúdica respetuosa que conecta con el niño desde el juego',
        'Modificación de conducta positiva (economía de fichas, límites sin maltrato)',
        'Orientación práctica para mamá y papá en cada cierre de etapa',
        'Coordinación de pautas escolares con docentes si la familia lo autoriza'
      ],
      en: [
        'Respectful play-based sessions tailored to ages 3 through 12',
        'Positive behavior reinforcement tools without harsh punishment',
        'Ongoing practical coaching for parents and caregivers',
        'Optional guidance notes for teachers when authorized'
      ]
    },
    sobreExperiencia: {
      es: [
        'Los niños no expresan su malestar como los adultos; suelen hacerlo mediante rabietas intensas, oposición a las normas, mordidas, miedos para dormir solos, timidez extrema en el colegio o dificultad para tolerar la frustración.',
        'En Consultorio América Perú combinamos Terapia del Juego con técnicas cognitivo-conductuales adaptadas a cada edad (3 a 12 años) para que el niño aprenda a nombrar sus emociones, esperar turnos, calmar su cuerpo y seguir rutinas diarias.',
        'Creemos firmemente que el éxito de la terapia infantil depende del equipo con la familia: por ello destinamos espacio de devolución continua con mamá y papá brindando herramientas exactas para manejar berrinches, horas de pantalla, deberes escolares y sueño en casa.',
        'Las sesiones infantiles se realizan presencialmente en Villa El Salvador (Lima); en los casos de asesoría directa a padres o preadolescentes (9-12 años) también habilitamos formato online.'
      ],
      en: [
        'Children communicate distress through behavior—frequent meltdowns, defiance, separation anxiety, bedtime fears, or school frustration.',
        'We blend structured Play Therapy with child-friendly CBT techniques so children ages 3–12 build emotional vocabulary, frustration tolerance, and flexible social habits.',
        'Because home environment drives lasting change, parents receive regular coaching with step-by-step routines for limits, screen habits, homework, and calm discipline.',
        'In-person clinic care in Villa El Salvador, Lima, plus online parent consultations.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Paso 01', hora: 'Sesión 1', titulo: 'Entrevista Inicial con Padres', desc: 'Evaluamos desarrollo evolutivo, rutina diaria, dinámica familiar y conductas objetivo sin etiquetar al niño.' },
        { fase: 'Paso 02', hora: 'Observación', titulo: 'Evaluación Lúdica del Niño', desc: 'Generamos vínculo seguro mediante el juego para observar regulación emocional, tolerancia y habilidades.' },
        { fase: 'Paso 03', hora: 'Intervención', titulo: 'Juego Terapéutico + Pautas en Casa', desc: 'Sesiones de entrenamiento emocional y refuerzo positivo semanal alineado con papá y mamá.' },
        { fase: 'Paso 04', hora: 'Avance', titulo: 'Devolución y Seguimiento Escolar', desc: 'Medimos disminución de conductas problema y orientamos pautas para casa o colegio.' }
      ],
      en: [
        { fase: 'Step 01', hora: 'Session 1', titulo: 'Parent History Intake', desc: 'Review developmental milestones, daily routines, and key behavior goals.' },
        { fase: 'Step 02', hora: 'Observation', titulo: 'Play-Based Child Assessment', desc: 'Build trust through guided play to assess regulation and frustration tolerance.' },
        { fase: 'Step 03', hora: 'Intervention', titulo: 'Play Therapy & Home Coaching', desc: 'Weekly child emotion skills paired with consistent positive reinforcement at home.' },
        { fase: 'Step 04', hora: 'Progress', titulo: 'Review & School Guidance', desc: 'Track behavioral improvements and share practical teacher strategies if needed.' }
      ]
    },
    noIncluye: {
      es: [
        'Terapia física, ocupacional o de lenguaje fonoaudiológica especializada.',
        'Batería diagnóstica formal completa (disponible en el servicio Evaluación TDAH / TEA).'
      ],
      en: [
        'Occupational, physical, or speech-language pathology therapies.',
        'Comprehensive formal diagnostic report (covered in our ADHD/ASD Assessment service).'
      ]
    },
    faqs: {
      es: [
        { q: '¿La primera sesión infantil es solo con los padres o también viene el niño?', a: 'Idealmente se recomienda iniciar con una entrevista inicial junto a mamá y papá para conversar abiertamente sobre lo que ocurre sin generar incomodidad en el niño, aunque si prefieren venir juntos nos adaptamos sin problema.' },
        { q: '¿Qué edades atienden en Terapia Infantil?', a: 'Atendemos niños desde los 3 años hasta los 12 años; a partir de los 13 años pasan al programa de Psicoterapia Adolescente.' },
        { q: '¿Cuándo empiezan a verse cambios en la conducta en casa?', a: 'Desde las primeras 3 a 4 sesiones los padres ya cuentan con herramientas claras para responder distinto ante los berrinches, reduciendo escaladas de conflicto en casa.' }
      ],
      en: [
        { q: 'Should parents come alone for the very first intake session?', a: 'We recommend parents attend first or join a brief parent-only conversation so history can be discussed openly before play sessions begin.' },
        { q: 'What age range does Child Therapy cover?', a: 'We serve children from age 3 to 12; teens 13+ join our adolescent psychotherapy track.' },
        { q: 'Are parents involved throughout the process?', a: 'Yes, ongoing parent coaching is a core part of our behavioral approach.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Psicólogo Infantil en Lima y Online | Consultorio América Peru',
        descripcion: 'Psicología infantil en Lima y online para niños de 3 a 12 años con rabietas, miedos o mala conducta. Jugando aprenden a calmarse, con guía útil para padres.',
        keywords: 'psicologo infantil lima, psicologo para ninos peru, rabietas ninos lima, problemas conducta infantil, consultorio america peru'
      },
      en: {
        titulo: 'Child Psychologist Lima and Online | Consultorio América Peru',
        descripcion: 'Child psychologist in Lima and online guidance for kids ages 3–12 facing tantrums, fears, or behavior issues. Kids learn calm habits while parents get tools.',
        keywords: 'child psychologist lima, kids behavior help peru, play therapy lima, tantrums help kids, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'terapia-aprendizaje-tea',
    servicioId: '50009',
    servicioIds: { es: '50009', en: '50010' },
    slug: 'terapia-aprendizaje-tea',
    servicioLang: 'srv_terapia-aprendizaje-tea',
    tipo: 'psicologia',
    orden: 5,
    pin: false,
    estado: 'publicado',
    precioPEN: 85,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-puzzle-piece',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/servicios/terapia-aprendizaje.webp',
    galeria: [
      { src: '/imgwii/servicios/terapia-aprendizaje.webp', alt: 'Terapia de aprendizaje y Teoría de la Mente para niños TEA' },
      { src: '/imgwii/terapeuta-notas.webp', alt: 'Material psicopedagógico personalizado y apoyos visuales' },
      { src: '/imgwii/consultorio-interior.webp', alt: 'Espacio tranquilo y sensorialmente amigable en Villa El Salvador' }
    ],
    horarios: ['09:00', '10:30', '12:00', '15:00', '16:30'],
    paquetes: [
      { id: 'sesion-1', label: { es: '1 Sesión Psicopedagógica (45 min)', en: '1 Learning / ASD Session (45 min)' }, sesiones: 1, precioPEN: 85 }
    ],
    nombre: { es: 'Terapia de Aprendizaje y Teoría de la Mente (TEA)', en: 'Learning Therapy & ASD Theory of Mind' },
    tituloLargo: {
      es: 'Terapia de Aprendizaje y Apoyo TEA en Lima: Atención, Lectoescritura y Teoría de la Mente',
      en: 'Learning Therapy & ASD Theory of Mind in Lima: Focus, Literacy & Social Understanding'
    },
    descripcion: {
      es: 'Intervención psicopedagógica individualizada para dificultades de lectura, cálculo y atención, junto a entrenamiento en Teoría de la Mente y habilidades sociales para niños TEA.',
      en: 'Individualized psychopedagogical support for attention, reading, and math challenges alongside Theory of Mind training for children on the autism spectrum.'
    },
    duracion: { es: '45 min', en: '45 mins' },
    enfoque: { es: 'Psicopedagógico & Neurodesarrollo', en: 'Psychopedagogical & Neurodevelopmental' },
    publico: { es: 'Niños y Escolares', en: 'Children & School Students' },
    modalidad: { es: 'Presencial Sede Sur', en: 'In-Person Clinic' },
    badge: { es: 'Neurodesarrollo', en: 'Neurodevelopment' },
    badgeIzq: { es: 'Plan Individual', en: 'Custom Plan' },
    badgeDer: { es: 'TEA & Aprendizaje', en: 'ASD & Learning' },
    garantias: {
      es: [
        'Material didáctico multisensorial y apoyos visuales estructurados',
        'Entrenamiento en funciones ejecutivas: atención, memoria de trabajo y planificación',
        'Trabajo especializado en Teoría de la Mente para comprensión social TEA',
        'Coordinación de adaptaciones curriculares con padres y docentes'
      ],
      en: [
        'Multisensory learning materials and structured visual supports',
        'Executive function training for attention, working memory, and planning',
        'Specialized Theory of Mind exercises for ASD social understanding',
        'Practical recommendations shared with parents and school teams'
      ]
    },
    sobreExperiencia: {
      es: [
        'Cada cerebro aprende a un ritmo y estilo diferente. Cuando un escolar presenta dificultades sostenidas en lectoescritura, comprensión lectora, razonamiento lógico o concentración en clase, insistir con más horas de tarea repetitiva solo genera rechazo y baja autoestima académica.',
        'Nuestra Terapia de Aprendizaje diseña un programa individual basado en el perfil neurocognitivo del niño, estimulando funciones ejecutivas (atención sostenida, memoria de trabajo, control inhibitorio) con actividades lúdicas y estructuradas.',
        'Además, contamos con intervención especializada en Teoría de la Mente para niños y adolescentes dentro del Espectro Autista (TEA) o Asperger: entrenamos la lectura de intenciones, emociones en los demás, juego simbólico, conversación recíproca y flexibilidad ante cambios.',
        'Las sesiones se realizan de manera presencial en Villa El Salvador (Lima), en un ambiente estructurado, predecible y libre de sobrecarga sensorial.'
      ],
      en: [
        'Every child processes information uniquely. When a student struggles with reading fluency, comprehension, focus, or math logic despite extra tutoring, repetitive drills often erode confidence.',
        'Our Learning Therapy builds core cognitive skills—sustained attention, working memory, and planning—through engaging multisensory interventions.',
        'For children on the Autism Spectrum (ASD), we offer structured Theory of Mind sessions focusing on perspective-taking, emotion recognition, flexible thinking, and reciprocal conversation.',
        'Delivered in-person at our calm, sensory-considerate Lima clinic.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Paso 01', hora: 'Evaluación', titulo: 'Perfil de Aprendizaje y Neurodesarrollo', desc: 'Revisamos cuadernos escolares, informes previos y aplicamos actividades base de atención y lectura.' },
        { fase: 'Paso 02', hora: 'Diseño', titulo: 'Plan Psicopedagógico a Medida', desc: 'Definimos metas concretas en lectura, atención o Teoría de la Mente respetando intereses del niño.' },
        { fase: 'Paso 03', hora: 'Sesiones', titulo: 'Estimulación Estructurada y Visual', desc: 'Sesiones semanales con agendas visuales, juegos cognitivos y refuerzo de autonomía escolar.' },
        { fase: 'Paso 04', hora: 'Red', titulo: 'Pautas para Familia y Colegio', desc: 'Entregamos adaptaciones sugeridas de evaluación y organización de estudio en casa.' }
      ],
      en: [
        { fase: 'Step 01', hora: 'Baseline', titulo: 'Learning & Neurodevelopmental Profile', desc: 'Review schoolwork, prior evaluations, and attention/literacy baselines.' },
        { fase: 'Step 02', hora: 'Planning', titulo: 'Individualized Intervention Plan', desc: 'Set clear milestones for reading, executive skills, or Theory of Mind.' },
        { fase: 'Step 03', hora: 'Sessions', titulo: 'Visual & Multisensory Practice', desc: 'Predictable weekly sessions using visual schedules and cognitive play.' },
        { fase: 'Step 04', hora: 'Support', titulo: 'Home & School Coordination', desc: 'Share structured study routines and classroom accommodation ideas.' }
      ]
    },
    noIncluye: {
      es: [
        'Nivelación escolar tradicional o reforzamiento mecánico de tareas diarias.',
        'Terapia fonoaudiológica de habla/deglución clínica.'
      ],
      en: [
        'Standard homework tutoring without cognitive-pedagogical planning.',
        'Medical speech/swallowing rehabilitation.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Qué es exactamente la Teoría de la Mente en niños con TEA?', a: 'Es la capacidad de comprender que las demás personas tienen pensamientos, intenciones, bromas y emociones propias. Entrenarla paso a paso con apoyos visuales mejora muchísimo la convivencia escolar y la amistad.' },
        { q: '¿Necesito contar ya con un diagnóstico formal para empezar?', a: 'No es obligatorio. Si aún no lo tienen, iniciamos desde las dificultades observadas o podemos coordinar primero el servicio de Evaluación y Descarte TDAH / TEA.' },
        { q: '¿Pueden orientar al colegio de mi hijo?', a: 'Sí, previa autorización de los padres elaboramos recomendaciones prácticas para que la docente adapte evaluaciones, ubicación en aula y tiempos.' }
      ],
      en: [
        { q: 'What is Theory of Mind training for ASD?', a: 'It helps children understand others’ thoughts, feelings, and social cues using visual stories and role-play, improving peer interaction.' },
        { q: 'Do we need a prior diagnosis to start Learning Therapy?', a: 'No, we can begin from observed learning needs or pair it with our formal ADHD/ASD assessment if helpful.' },
        { q: 'Do you coordinate with schools?', a: 'Yes, upon parental consent we share practical classroom recommendations with teachers.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Terapia Aprendizaje y TEA en Lima | Consultorio América Peru',
        descripcion: 'Apoyo infantil en Lima y atención online para mejorar lectura, atención, tareas escolares y habilidades sociales en niños con problemas de aprendizaje o TEA.',
        keywords: 'terapia de aprendizaje lima, terapia autismo tea ninos, problemas lectura atencion lima, psicologo escolar online peru, consultorio america peru'
      },
      en: {
        titulo: 'Learning & Autism Therapy in Lima | Consultorio América Peru',
        descripcion: 'Support in Lima and online for children struggling with reading, focus, school homework, or autism (ASD). Patient step-by-step progress together with parents.',
        keywords: 'autism therapy kids lima, learning support lima, reading focus help peru, child social skills, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'evaluacion-descarte-tdah-tea',
    servicioId: '50011',
    servicioIds: { es: '50011', en: '50012' },
    slug: 'evaluacion-descarte-tdah-tea',
    servicioLang: 'srv_evaluacion-descarte-tdah-tea',
    tipo: 'psicologia',
    orden: 6,
    pin: false,
    estado: 'publicado',
    precioPEN: 100,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-clipboard-check',
    tagClase: 'badge-oro',
    imagen: '/imgwii/servicios/evaluacion-diagnostica.webp',
    galeria: [
      { src: '/imgwii/servicios/evaluacion-diagnostica.webp', alt: 'Evaluación psicológica diagnóstica TDAH y TEA con pruebas estandarizadas' },
      { src: '/imgwii/terapeuta-notas.webp', alt: 'Informe psicológico oficial firmado y sellado con C.Ps.P. 49425' },
      { src: '/imgwii/consultorio-interior.webp', alt: 'Sesión de devolución y entrega de resultados diagnósticos en Lima' }
    ],
    horarios: ['09:00', '10:30', '15:00', '16:30'],
    paquetes: [
      { id: 'sesion-eval', label: { es: 'Por Sesión de Evaluación', en: 'Per Assessment Session' }, sesiones: 1, precioPEN: 100 }
    ],
    nombre: { es: 'Evaluación y Descarte Diagnóstico TDAH / TEA', en: 'ADHD / ASD Diagnostic Assessment' },
    tituloLargo: {
      es: 'Evaluación y Descarte TDAH y TEA en Lima y Online: Batería Clínica + Informe C.Ps.P. 49425',
      en: 'ADHD & ASD Diagnostic Assessment in Lima & Online: Official Licensed Report'
    },
    descripcion: {
      es: 'Batería diagnóstica integral para niños, adolescentes y adultos con sospecha de TDAH, TEA, ansiedad o dificultades de aprendizaje. Incluye informe psicológico oficial C.Ps.P.',
      en: 'Comprehensive psychometric assessment for children, teens, and adults exploring ADHD, ASD, or learning profiles, including a formal licensed C.Ps.P. report.'
    },
    duracion: { es: 'Batería Completa (4 a 5 sesiones)', en: 'Full Battery (4 to 5 sessions)' },
    enfoque: { es: 'Evaluación Neurocognitiva & Diagnóstica', en: 'Neurocognitive & Diagnostic Assessment' },
    publico: { es: 'Niños, Adolescentes y Adultos', en: 'Children, Teens & Adults' },
    modalidad: { es: 'Presencial y Online', en: 'In-Person & Online' },
    badge: { es: 'Informe C.Ps.P.', en: 'Official Report' },
    badgeIzq: { es: '4 a 5 Sesiones', en: '4 to 5 Sessions' },
    badgeDer: { es: 'Informe Oficial', en: 'Official Report' },
    garantias: {
      es: [
        'Batería psicométrica, escalas conductuales y observación clínica rigurosa',
        'Informe psicológico detallado firmado y sellado (C.Ps.P. N° 49425)',
        'Válido ante instituciones educativas, centros laborales y especialistas médicos',
        'Sesión de devolución personalizada explicando fortalezas, resultados y plan'
      ],
      en: [
        'Standardized psychometric tests, behavior scales, and structured interview',
        'Comprehensive clinical report signed and stamped (C.Ps.P. N° 49425)',
        'Accepted by schools, universities, workplaces, and medical specialists',
        'Dedicated feedback session explaining strengths and treatment roadmap'
      ]
    },
    sobreExperiencia: {
      es: [
        'Vivir con dudas sobre déficit de atención (TDAH), espectro autista (TEA), dislexia o un perfil cognitivo particular genera años de autoexigencia injusta tanto en niños en etapa escolar como en adultos que sienten que "se esfuerzan el doble" para rendir.',
        'Un descarte clínico serio nunca se resume en un test rápido de internet. Nuestra evaluación combina entrevista evolutiva profunda, escalas validadas para informantes (padres/pareja/docentes), pruebas estandarizadas de atención, funciones ejecutivas y cognición social.',
        'Al integrar los resultados, redactamos un informe psicológico oficial completo con firma y sello oficial vigente C.Ps.P. N° 49425, útil para colegios, universidades, trámites médicos o inicio de terapia dirigida.',
        'Realizamos evaluaciones presenciales en Villa El Salvador (Lima) y adaptamos baterías estandarizadas validadas para evaluación online en adolescentes y adultos.'
      ],
      en: [
        'Living without clarity about ADHD, Autism Spectrum (ASD), or executive functioning challenges often causes years of unnecessary frustration in school, university, or career.',
        'A reliable assessment goes far beyond online quizzes. We integrate structured developmental interviews, standardized attention and executive-function measures, and multi-informant scales.',
        'Upon scoring and clinical integration, you receive a formal signed psychological report (C.Ps.P. N° 49425) recognized by schools and healthcare providers, alongside a full feedback session.',
        'Available in-person in Lima and via validated online protocols for teens and adults.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Paso 01', hora: 'Sesión 1', titulo: 'Entrevista Clínica e Historia Evolutiva', desc: 'Exploramos antecedentes de desarrollo, historia escolar/laboral y motivos del descarte.' },
        { fase: 'Paso 02', hora: 'Sesiones 2-3', titulo: 'Aplicación de Batería Psicométrica', desc: 'Aplicamos pruebas estandarizadas de atención, funciones ejecutivas, perfil emocional y social.' },
        { fase: 'Paso 03', hora: 'Análisis', titulo: 'Calificación e Integración Diagnóstica', desc: 'Cruce técnico cuantitativo y cualitativo conforme a criterios clínicos internacionales vigentes.' },
        { fase: 'Paso 04', hora: 'Devolución', titulo: 'Entrega de Informe Oficial C.Ps.P.', desc: 'Sesión explicativa paso a paso con entrega del documento digital e impreso y plan sugerido.' }
      ],
      en: [
        { fase: 'Step 01', hora: 'Session 1', titulo: 'Developmental Intake Interview', desc: 'Document childhood history, academic/work background, and clinical questions.' },
        { fase: 'Step 02', hora: 'Sessions 2-3', titulo: 'Standardized Testing Battery', desc: 'Administer attention, executive, emotional, and social cognition measures.' },
        { fase: 'Step 03', hora: 'Scoring', titulo: 'Clinical Integration', desc: 'Synthesize test scores and qualitative observations against diagnostic standards.' },
        { fase: 'Step 04', hora: 'Delivery', titulo: 'Official C.Ps.P. Report & Plan', desc: 'Deliver signed PDF/print report with clear home, school, or workplace guidance.' }
      ]
    },
    noIncluye: {
      es: [
        'Consulta neurológica o receta médica psiquiátrica (el informe facilita la interconsulta).',
        'Peritajes forenses judiciales civiles o penales.'
      ],
      en: [
        'Neurological medical exams or psychiatric prescriptions.',
        'Court-ordered forensic legal assessments.'
      ]
    },
    faqs: {
      es: [
        { q: '¿El informe diagnóstico tiene validez en colegios o ante psiquiatra/neurólogo?', a: 'Sí, el informe va firmado y sellado por psicóloga clínica colegiada y habilitada (C.Ps.P. N° 49425), cumpliendo los estándares técnicos solicitados por instituciones educativas y especialistas médicos.' },
        { q: '¿También realizan descarte de TDAH y TEA en adultos?', a: 'Sí, evaluamos con frecuencia a jóvenes universitarios y adultos que buscan comprender su atención, agotamiento o neurodivergencia no detectada en la infancia.' },
        { q: '¿Cuántas sesiones toma y en cuánto tiempo entregan el informe?', a: 'La batería habitual toma de 4 a 5 sesiones; el informe escrito se entrega en la sesión de devolución dentro de los 5 días hábiles posteriores a completar las pruebas.' }
      ],
      en: [
        { q: 'Is the psychological report accepted by schools and doctors?', a: 'Yes, it carries official active licensure signature and stamp (C.Ps.P. N° 49425).' },
        { q: 'Do you assess ADHD and ASD in adults too?', a: 'Yes, we frequently evaluate university students and adults seeking diagnostic clarity.' },
        { q: 'How many sessions are required for the full report?', a: 'Typically 4 to 5 structured sessions, with written report delivery during the final feedback meeting.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Evaluación TDAH y TEA Lima y Online | Consultorio América Peru',
        descripcion: 'Descarte de TDAH y autismo (TEA) para niños, jóvenes y adultos en Lima y atención online. Pruebas completas e informe psicológico válido ante colegios hoy.',
        keywords: 'descarte tdah lima, evaluacion autismo tea lima, test psicologico tdah adultos ninos, informe psicologico colegio peru, consultorio america peru'
      },
      en: {
        titulo: 'ADHD & ASD Assessment Lima & Online | Consultorio América Peru',
        descripcion: 'Complete ADHD and autism (ASD) evaluation for kids, teens, and adults in Lima and online. Detailed testing process with an official report accepted by schools.',
        keywords: 'adhd test lima, autism assessment peru, school psychological report lima, adult adhd evaluation peru, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'taller-habilidades-sociales',
    servicioId: '50013',
    servicioIds: { es: '50013', en: '50014' },
    slug: 'taller-habilidades-sociales',
    servicioLang: 'srv_taller-habilidades-sociales',
    tipo: 'taller',
    orden: 7,
    pin: true,
    estado: 'publicado',
    precioPEN: 50,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-users',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/talleres/taller-habilidades-sociales.webp',
    galeria: [
      { src: '/imgwii/talleres/taller-habilidades-sociales.webp', alt: 'Taller grupal de habilidades sociales para adolescentes en Lima' },
      { src: '/imgwii/taller-bienestar.webp', alt: 'Dinámicas vivenciales en grupos reducidos por edades' },
      { src: '/imgwii/sala-espera.webp', alt: 'Instalaciones seguras de Consultorio América Perú en Villa El Salvador' }
    ],
    horarios: ['10:30', '16:30', '18:00'],
    paquetes: [
      { id: 'sesion-taller', label: { es: 'Inscripción por Sesión', en: 'Per Workshop Session' }, sesiones: 1, precioPEN: 50 }
    ],
    nombre: { es: 'Taller de Habilidades Sociales y Comunicación Asertiva', en: 'Social Skills & Assertive Communication Workshop' },
    tituloLargo: {
      es: 'Taller de Habilidades Sociales para Adolescentes en Lima: Vence la Timidez y Sé Asertivo',
      en: 'Teen Social Skills & Assertiveness Workshop in Lima: Confidence & Peer Connection'
    },
    descripcion: {
      es: 'Dinámicas grupales seguras para vencer la timidez, iniciar conversaciones, defender límites frente a la presión escolar y construir amistades saludables.',
      en: 'Engaging small-group sessions helping pre-teens and teens overcome shyness, set healthy peer boundaries, and communicate with confidence.'
    },
    duracion: { es: '4 Sesiones (90 min c/u)', en: '4 Sessions (90 mins each)' },
    enfoque: { es: 'Vivencial & Entrenamiento Asertivo', en: 'Experiential & Assertiveness Training' },
    publico: { es: 'Púberes y Adolescentes', en: 'Pre-teens & Adolescents' },
    modalidad: { es: 'Grupal Presencial Sede Sur', en: 'In-Person Group Session' },
    badge: { es: 'Más Solicitado', en: 'Most Popular' },
    badgeIzq: { es: '4 Sesiones · 90m', en: '4 Sessions · 90m' },
    badgeDer: { es: 'Grupos Reducidos', en: 'Small Groups' },
    garantias: {
      es: [
        'Grupos reducidos de 6 a 10 participantes agrupados por edad similar',
        'Role-playing práctico de situaciones escolares y cotidianas reales',
        'Informe breve de desenvolvimiento y recomendaciones para los padres',
        'Material impreso y certificado de participación al concluir el módulo'
      ],
      en: [
        'Small age-matched groups (6–10 teens) for individualized attention',
        'Guided role-play of real school and social situations',
        'Parent progress summary with practical recommendations',
        'Printed workbook and completion certificate included'
      ]
    },
    sobreExperiencia: {
      es: [
        'La etapa escolar y adolescente trae retos sociales intensos: quedarse callado en clase por temor a equivocarse, no saber cómo acercarse a un grupo nuevo, ceder ante presiones para encajar o responder de forma brusca cuando algo incomoda.',
        'En nuestro Taller de Habilidades Sociales los participantes practican en un ambiente seguro —sin burlas ni competencia— cómo sostener el contacto visual, iniciar y mantener conversaciones, expresar desacuerdos con respeto y decir "no" sin culpa.',
        'Dividimos los grupos rigurosamente por rango de edad (púberes de 10-12 años y adolescentes de 13-17 años) para que incluso los chicos más tímidos se sientan cómodos y acompañados por pares en la misma sintonía.',
        'El taller incluye materiales dinámicos en nuestra sede de Villa El Salvador (Lima) y cierra con un reporte de avances para las familias.'
      ],
      en: [
        'Pre-teens and teenagers often struggle with speaking up in class, starting conversations, handling peer pressure, or setting boundaries without feeling guilty.',
        'Through structured games and guided role-playing in a judgment-free group, participants learn active listening, eye contact, assertive refusals, and friendship-building skills.',
        'Groups are carefully matched by age so shy participants feel genuinely supported rather than overwhelmed.',
        'Held in-person at our Villa El Salvador clinic, concluding with practical progress feedback for parents.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Sesión 01', hora: '90 min', titulo: 'Integración y Escucha Activa', desc: 'Dinámicas rompehielos, postura corporal abierta y lectura de señales sociales positivas.' },
        { fase: 'Sesión 02', hora: '90 min', titulo: 'Comunicación Asertiva en Acción', desc: 'Diferenciar respuesta pasiva, agresiva y asertiva mediante juegos de rol cotidianos.' },
        { fase: 'Sesión 03', hora: '90 min', titulo: 'Límites, Burlas y Presión de Grupo', desc: 'Estrategias prácticas para decir "no", pedir ayuda y manejar conflictos escolares.' },
        { fase: 'Sesión 04', hora: '90 min', titulo: 'Consolidación y Cierre con Padres', desc: 'Reto grupal final, entrega de certificado y devolución personalizada a cada familia.' }
      ],
      en: [
        { fase: 'Session 01', hora: '90 min', titulo: 'Icebreakers & Active Listening', desc: 'Build safety, open body language, and basic conversation starters.' },
        { fase: 'Session 02', hora: '90 min', titulo: 'Assertiveness Training', desc: 'Role-play passive, aggressive, and assertive communication styles.' },
        { fase: 'Session 03', hora: '90 min', titulo: 'Peer Pressure & Boundaries', desc: 'Practice refusing unwanted pressure and navigating teasing respectfully.' },
        { fase: 'Session 04', hora: '90 min', titulo: 'Closing & Parent Feedback', desc: 'Final group showcase, certificate, and personalized guidance for home.' }
      ]
    },
    noIncluye: {
      es: [
        'Psicoterapia clínica individual (disponible por separado si se detecta ansiedad social severa).',
        'Movilidad de traslado hacia el consultorio.'
      ],
      en: [
        'One-on-one clinical psychotherapy (available separately if severe social anxiety is present).',
        'Transportation to and from the clinic.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Cuántos participantes hay por grupo y qué edades se juntan?', a: 'Mantenemos grupos reducidos de máximo 8 a 10 participantes separados por edad (10-12 años y 13-17 años) para cuidar la confianza de los más introvertidos.' },
        { q: '¿Qué pasa si mi hijo es muy tímido y no quiere hablar el primer día?', a: 'Nuestras psicólogas nunca obligan ni exponen abruptamente a nadie; las dinámicas iniciales son graduales para que gane confianza a su propio ritmo.' },
        { q: '¿Puedo inscribirlo a todo el módulo de 4 sesiones?', a: 'Sí, puedes cancelar por sesión (S/ 50) o reservar el Módulo Completo de 4 sesiones con descuento (S/ 180) incluyendo materiales y constancia.' }
      ],
      en: [
        { q: 'How large are the workshop groups?', a: 'Groups stay small (8–10 max) and separated by age band so every participant gets personal coaching.' },
        { q: 'What if my teen is very shy on day one?', a: 'Nobody is ever put on the spot; activities warm up gradually so shy teens participate comfortably.' },
        { q: 'Are materials and certificate included?', a: 'Yes, full workbook materials and a completion certificate are included.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Taller Habilidades Sociales en Lima | Consultorio América Peru',
        descripcion: 'Taller presencial en Lima para que adolescentes y jóvenes venzan la timidez, hagan nuevos amigos, expresen sus ideas y hablen con mayor seguridad emocional.',
        keywords: 'taller habilidades sociales lima, taller para adolescentes timidos, hacer amigos jovenes lima, confianza juvenil peru, consultorio america peru'
      },
      en: {
        titulo: 'Teen Social Skills Workshop in Lima | Consultorio América Peru',
        descripcion: 'Practical group workshop in Lima and online helping teens overcome shyness, build lasting friendships, express opinions clearly, and speak with real confidence.',
        keywords: 'teen social skills lima, shyness help teens peru, youth confidence workshop, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'taller-amor-propio-sexualidad',
    servicioId: '50015',
    servicioIds: { es: '50015', en: '50016' },
    slug: 'taller-amor-propio-sexualidad',
    servicioLang: 'srv_taller-amor-propio-sexualidad',
    tipo: 'taller',
    orden: 8,
    pin: false,
    estado: 'publicado',
    precioPEN: 50,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-hand-holding-heart',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/talleres/taller-amor-propio-sexualidad.webp',
    galeria: [
      { src: '/imgwii/talleres/taller-amor-propio-sexualidad.webp', alt: 'Taller de autoestima, amor propio y afectividad saludable' },
      { src: '/imgwii/taller-bienestar.webp', alt: 'Espacio de diálogo guiado sobre respeto y límites afectivos' },
      { src: '/imgwii/terapia-online-laptop.webp', alt: 'Disponible en formato presencial Lima y grupal online' }
    ],
    horarios: ['10:30', '16:30', '18:00'],
    paquetes: [
      { id: 'sesion-taller', label: { es: 'Inscripción por Sesión', en: 'Per Session' }, sesiones: 1, precioPEN: 50 }
    ],
    nombre: { es: 'Taller de Amor Propio, Autoestima y Afectividad', en: 'Self-Esteem, Healthy Relationships & Sexuality Workshop' },
    tituloLargo: {
      es: 'Taller de Autoestima, Amor Propio y Afectividad Responsable para Jóvenes y Adolescentes',
      en: 'Self-Esteem, Personal Boundaries & Healthy Relationships Workshop'
    },
    descripcion: {
      es: 'Módulo formativo para fortalecer identidad personal, imagen corporal positiva, límites frente a relaciones dañinas y afectividad informada basada en respeto mutuo.',
      en: 'Psychoeducational workshop fostering healthy self-esteem, positive body image, relationship boundaries, and respectful communication.'
    },
    duracion: { es: '4 Sesiones (90 min c/u)', en: '4 Sessions (90 mins each)' },
    enfoque: { es: 'Psicoterapéutico & Humanista', en: 'Psychotherapeutic & Humanistic' },
    publico: { es: 'Adolescentes y Jóvenes', en: 'Teens & Young Adults' },
    modalidad: { es: 'Presencial y Online', en: 'In-Person & Online' },
    badge: { es: 'Recomendado', en: 'Recommended' },
    badgeIzq: { es: '4 Sesiones · 90m', en: '4 Sessions · 90m' },
    badgeDer: { es: 'Material Incluido', en: 'Workbook Included' },
    garantias: {
      es: [
        'Abordaje científico, ético y libre de tabúes o estigmas',
        'Guía práctica de autocompasión y aceptación corporal frente a redes sociales',
        'Identificación temprana de señales de alerta en amistades y enamoramiento',
        'Cuadernillo de ejercicios y modalidad presencial u online'
      ],
      en: [
        'Science-based, respectful, and age-appropriate curriculum',
        'Practical self-compassion tools to counter social media pressure',
        'Recognizing healthy boundaries vs red flags in friendships and dating',
        'Digital workbook included for in-person or online attendees'
      ]
    },
    sobreExperiencia: {
      es: [
        'La presión estética de las redes sociales, las comparaciones constantes y el temor al rechazo llevan a muchos adolescentes y jóvenes a descuidar su valor personal o tolerar vínculos afectivos desequilibrados.',
        'Este taller brinda un espacio cálido, confidencial y profesional para construir una autoestima sólida desde la aceptación personal, aprender a hablarse sin autocrítica destructiva y cuidar la salud emocional.',
        'Trabajamos además educación afectiva integral y prevención de relaciones de dependencia o control digital (revisión de contraseñas, celos disfrazados de cuidado, consentimiento y comunicación clara).',
        'Disponible en grupos presenciales en Villa El Salvador (Lima) o en salas reducidas online por Google Meet.'
      ],
      en: [
        'Social comparison and peer pressure can quickly undermine young people’s confidence, body acceptance, and relationship boundaries.',
        'In this supportive workshop, participants build grounded self-worth, reduce harsh self-criticism, and learn what healthy mutual respect looks like in friendships and early dating.',
        'We address digital boundaries, emotional manipulation awareness, and respectful consent with clarity and clinical professionalism.',
        'Offered in-person in Lima and via interactive Google Meet cohorts.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Sesión 01', hora: '90 min', titulo: 'Identidad y Autoconocimiento', desc: 'Desmontar el crítico interno y reconocer fortalezas genuinas más allá de la aprobación externa.' },
        { fase: 'Sesión 02', hora: '90 min', titulo: 'Imagen Corporal y Redes Sociales', desc: 'Alfabetización digital y relación saludable con el cuerpo y el descanso.' },
        { fase: 'Sesión 03', hora: '90 min', titulo: 'Afectividad Sana y Señales de Alerta', desc: 'Diferenciar amor y cuidado de control emocional, celos y presión afectiva.' },
        { fase: 'Sesión 04', hora: '90 min', titulo: 'Límites y Proyecto Personal', desc: 'Plan personal de autocuidado, comunicación honesta y certificado del módulo.' }
      ],
      en: [
        { fase: 'Session 01', hora: '90 min', titulo: 'Identity & Self-Worth', desc: 'Quiet the inner critic and anchor confidence in personal values.' },
        { fase: 'Session 02', hora: '90 min', titulo: 'Body Image & Social Media', desc: 'Build healthy media literacy and body respect.' },
        { fase: 'Session 03', hora: '90 min', titulo: 'Healthy Relationships & Red Flags', desc: 'Distinguish mutual care from jealousy, pressure, or control.' },
        { fase: 'Session 04', hora: '90 min', titulo: 'Boundaries & Self-Care Plan', desc: 'Leave with clear personal standards and completion certificate.' }
      ]
    },
    noIncluye: {
      es: [
        'Atención clínica de crisis agudas o trastornos alimentarios complejos (requieren terapia individual).',
        'Consultas ginecológicas o médicas especializadas.'
      ],
      en: [
        'Individual clinical treatment for severe eating disorders or acute crises.',
        'Medical or gynecological consultations.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Qué temas de afectividad y sexualidad abordan con adolescentes?', a: 'Trabajamos autoestima, consentimiento, respeto por el propio cuerpo, límites digitales seguros y prevención de vínculos dependientes acorde a la edad.' },
        { q: '¿Se requiere autorización de los padres para menores de edad?', a: 'Sí, para menores de 18 años la inscripción la realiza mamá, papá o apoderado responsable.' },
        { q: '¿Incluye guía o cuadernillo de trabajo?', a: 'Sí, cada asistente recibe material práctico de autoconocimiento y estrategias de cuidado.' }
      ],
      en: [
        { q: 'Are topics tailored appropriately for teens?', a: 'Yes, content emphasizes dignity, consent, healthy digital habits, and emotional respect matched to age.' },
        { q: 'Does a parent register minor participants?', a: 'Yes, parent or guardian enrollment is required for participants under 18.' },
        { q: 'Can this be taken online?', a: 'Yes, we run both Lima in-person cohorts and live Google Meet groups.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Taller Autoestima y Amor Propio Lima | Consultorio América Peru',
        descripcion: 'Taller vivencial en Lima y atención online para adolescentes y jóvenes. Fortalece tu autoestima, seguridad personal y aprende a cuidar tus límites sanos hoy.',
        keywords: 'taller autoestima adolescentes lima, amor propio jovenes peru, seguridad personal adolescente, taller jovenes online, consultorio america peru'
      },
      en: {
        titulo: 'Teen Self-Esteem Workshop in Lima | Consultorio América Peru',
        descripcion: 'Empowering workshop in Lima and online helping teens and young adults build lasting self-worth, personal security, and healthy limits in everyday life today.',
        keywords: 'self esteem teens lima, youth confidence peru, healthy relationships workshop, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'taller-inteligencia-emocional',
    servicioId: '50017',
    servicioIds: { es: '50017', en: '50018' },
    slug: 'taller-inteligencia-emocional',
    servicioLang: 'srv_taller-inteligencia-emocional',
    tipo: 'taller',
    orden: 9,
    pin: false,
    estado: 'publicado',
    precioPEN: 50,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-face-smile-beam',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/talleres/taller-inteligencia-emocional.webp',
    galeria: [
      { src: '/imgwii/talleres/taller-inteligencia-emocional.webp', alt: 'Taller lúdico de inteligencia emocional para niños en Lima' },
      { src: '/imgwii/terapia-infantil.webp', alt: 'Juegos de calma y manejo de la frustración infantil' },
      { src: '/imgwii/taller-bienestar.webp', alt: 'Participación segura de niños y púberes en Villa El Salvador' }
    ],
    horarios: ['10:30', '15:00', '16:30'],
    paquetes: [
      { id: 'sesion-taller', label: { es: 'Inscripción por Sesión', en: 'Per Session' }, sesiones: 1, precioPEN: 50 }
    ],
    nombre: { es: 'Taller de Inteligencia Emocional y Autorregulación', en: 'Emotional Intelligence & Self-Regulation Workshop' },
    tituloLargo: {
      es: 'Taller de Inteligencia Emocional para Niños en Lima: Control de Ira, Frustración y Calma',
      en: 'Kids Emotional Intelligence Workshop in Lima: Calm, Empathy & Frustration Tolerance'
    },
    descripcion: {
      es: 'Taller práctico basado en juego y mindfulness infantil para identificar emociones, bajar la intensidad del enojo sin agresión y tolerar mejor la frustración diaria.',
      en: 'Playful CBT and mindful regulation workshop helping kids identify feelings, calm anger safely, and strengthen frustration tolerance.'
    },
    duracion: { es: '4 Sesiones (75 min c/u)', en: '4 Sessions (75 mins each)' },
    enfoque: { es: 'Cognitivo Conductual & Mindfulness Lúdico', en: 'CBT & Playful Mindfulness' },
    publico: { es: 'Niños y Púberes', en: 'Children & Pre-teens' },
    modalidad: { es: 'Grupal Presencial Sede Sur', en: 'In-Person Group Session' },
    badge: { es: 'Formativo', en: 'Formative' },
    badgeIzq: { es: '4 Sesiones · 75m', en: '4 Sessions · 75m' },
    badgeDer: { es: 'Guía para Casa', en: 'Home Guide' },
    garantias: {
      es: [
        'Juegos vivenciales, cuentos y semáforo emocional adaptado a niños',
        'Técnicas rápidas de respiración y descarga física saludable',
        'Kit visual impreso ("Caja de la Calma") para aplicar en casa',
        'Orientación práctica final para reforzar hábitos junto a los padres'
      ],
      en: [
        'Engaging games, stories, and kid-friendly emotional regulation charts',
        'Simple breathing and safe sensory reset strategies',
        'Take-home "Calm Kit" visual guide for everyday routines',
        'Parent closing orientation to sustain calm habits at home'
      ]
    },
    sobreExperiencia: {
      es: [
        'Muchas veces pedimos a los niños que "se calmen" sin haberles enseñado antes qué pasa en su cuerpo cuando sienten frustración, miedo, celos o rabia ante perder un juego o recibir un límite.',
        'En nuestro Taller de Inteligencia Emocional y Autorregulación transformamos conceptos de Terapia Cognitivo-Conductual (TCC) y Mindfulness infantil en dinámicas divertidas: reconocen señales físicas tempranas del enojo, arman su termómetro emocional y ensayan estrategias seguras para volver a la calma sin gritar ni golpear.',
        'Además, fortalecemos la empatía hacia compañeros y hermanos mediante juegos cooperativos que premian el autocontrol y la comunicación de necesidades.',
        'Al cierre de cada módulo presencial en Villa El Salvador (Lima), entregamos a los padres una guía ilustrada para continuar practicando el "Rincón de la Calma" en el hogar.'
      ],
      en: [
        'Telling kids to "calm down" rarely works if they haven’t learned how to spot anger signals or self-soothe when disappointed.',
        'Our workshop turns CBT and playful mindfulness into engaging group activities where children recognize body cues, use an emotion thermometer, and practice safe cool-down strategies.',
        'Cooperative games also nurture empathy, turn-taking, and healthy expression with peers and siblings.',
        'Parents receive an illustrated home toolkit to maintain a supportive "Calm Corner" after the workshop.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Sesión 01', hora: '75 min', titulo: 'Detective de Emociones', desc: 'Identificamos alegría, miedo, tristeza, enojo y frustración en gestos y sensaciones físicas.' },
        { fase: 'Sesión 02', hora: '75 min', titulo: 'El Semáforo de la Calma', desc: 'Detener el impulso, respirar en 4 tiempos y elegir respuestas seguras cuando algo molesta.' },
        { fase: 'Sesión 03', hora: '75 min', titulo: 'Tolerancia al Error y Empatía', desc: 'Aprender a perder en juegos sin explotar y comprender cómo se sienten los amigos.' },
        { fase: 'Sesión 04', hora: '75 min', titulo: 'Mi Caja de la Calma en Casa', desc: 'Creación del kit personal y sesión breve de orientación práctica para mamá y papá.' }
      ],
      en: [
        { fase: 'Session 01', hora: '75 min', titulo: 'Emotion Detectives', desc: 'Spot body sensations and facial cues for anger, worry, and joy.' },
        { fase: 'Session 02', hora: '75 min', titulo: 'The Calm Stoplight', desc: 'Pause impulses, practice playful breathing, and choose safe reactions.' },
        { fase: 'Session 03', hora: '75 min', titulo: 'Mistake Tolerance & Empathy', desc: 'Handle losing gracefully in games and recognize peers’ feelings.' },
        { fase: 'Session 04', hora: '75 min', titulo: 'Home Calm Kit', desc: 'Assemble a personalized calm toolkit with parent takeaway guidance.' }
      ]
    },
    noIncluye: {
      es: [
        'Tratamiento psicoterapéutico individual para crisis conductuales severas.',
        'Evaluación neuropsicológica diagnóstica.'
      ],
      en: [
        'Individual clinical therapy for severe conduct crises.',
        'Diagnostic psychometric assessment.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Para qué edades está pensado el taller de Inteligencia Emocional?', a: 'Organizamos grupos de niños de 5 a 8 años y grupos de preadolescentes de 9 a 12 años para adaptar juegos y ejemplos a su madurez.' },
        { q: '¿Ayuda si mi hijo llora o se molesta mucho cuando pierde o algo no le sale a la primera?', a: 'Sí, ese es justamente uno de los ejes centrales del taller: entrenar tolerancia a la frustración de manera lúdica sin castigos.' },
        { q: '¿Entregarán pautas para que nosotros como padres sepamos actuar en casa?', a: 'Sí, al terminar el módulo entregamos la guía impresa "Caja de la Calma" y pautas breves para papás.' }
      ],
      en: [
        { q: 'What age groups are separated?', a: 'We run cohorts for ages 5–8 and ages 9–12 so activities match maturity level.' },
        { q: 'Will it help a child who gets easily frustrated over mistakes?', a: 'Yes, mistake tolerance and calm recovery are core weekly practices.' },
        { q: 'Do parents get practical home materials?', a: 'Yes, an illustrated Calm Corner guide is included for families.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Inteligencia Emocional Niños Lima | Consultorio América Peru',
        descripcion: 'Taller práctico en Lima para que los niños aprendan a controlar el enojo, manejar la frustración diaria y expresar lo que sienten con mucha calma y alegría.',
        keywords: 'taller inteligencia emocional ninos lima, controlar enojo ninos, frustracion infantil peru, taller emociones ninos lima, consultorio america peru'
      },
      en: {
        titulo: 'Kids Emotional Intelligence Workshop | Consultorio América Peru',
        descripcion: 'Engaging workshop in Lima and online teaching children how to manage strong anger, handle everyday frustration, and share feelings with genuine calm and joy.',
        keywords: 'kids emotional skills lima, child anger help peru, kids feelings workshop lima, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'taller-expresion-artistica',
    servicioId: '50019',
    servicioIds: { es: '50019', en: '50020' },
    slug: 'taller-expresion-artistica',
    servicioLang: 'srv_taller-expresion-artistica',
    tipo: 'taller',
    orden: 10,
    pin: false,
    estado: 'publicado',
    precioPEN: 55,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-palette',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/talleres/taller-expresion-artistica.webp',
    galeria: [
      { src: '/imgwii/talleres/taller-expresion-artistica.webp', alt: 'Taller de arteterapia, pintura y teatro terapéutico en Lima' },
      { src: '/imgwii/taller-bienestar.webp', alt: 'Expresión creativa libre para niños y adolescentes' },
      { src: '/imgwii/consultorio-interior.webp', alt: 'Ambiente preparado con materiales artísticos incluidos' }
    ],
    horarios: ['10:30', '15:00', '16:30'],
    paquetes: [
      { id: 'sesion-taller', label: { es: '1 Sesión (Materiales Incluidos)', en: '1 Session (Materials Included)' }, sesiones: 1, precioPEN: 55 }
    ],
    nombre: { es: 'Taller de Expresión Artística y Teatro Terapéutico', en: 'Art Expression & Therapeutic Theater Workshop' },
    tituloLargo: {
      es: 'Taller de Arteterapia y Teatro Terapéutico en Lima: Emociones, Creatividad y Confianza',
      en: 'Art Therapy & Therapeutic Theater Workshop in Lima for Kids & Teens'
    },
    descripcion: {
      es: 'Espacio vivencial con pintura, moldeado en arcilla, música y juegos escénicos para liberar estrés escolar, canalizar emociones y vencer la inhibición con alegría.',
      en: 'Hands-on art therapy, clay modeling, and playful theater workshop helping children and teens express feelings and release stress.'
    },
    duracion: { es: '4 Sesiones (90 min c/u)', en: '4 Sessions (90 mins each)' },
    enfoque: { es: 'Arteterapia & Psicodrama', en: 'Art Therapy & Psychodrama' },
    publico: { es: 'Niños y Adolescentes', en: 'Children & Teens' },
    modalidad: { es: 'Grupal Presencial Sede Sur', en: 'In-Person Group Session' },
    badge: { es: 'Creativo', en: 'Creative' },
    badgeIzq: { es: 'Materiales Incluidos', en: 'Materials Included' },
    badgeDer: { es: 'Muestra Final', en: 'Final Showcase' },
    garantias: {
      es: [
        'Todos los materiales artísticos incluidos (témperas, lienzos, arcilla y collage)',
        'Cero calificaciones ni presión competitiva: énfasis en bienestar emocional',
        'Estimulación de confianza corporal y espontaneidad mediante teatro lúdico',
        'Muestra artística final compartida con las familias'
      ],
      en: [
        'All art materials included (paints, canvases, clay, collage supplies)',
        'Zero artistic grading: 100% focus on joyful emotional expression',
        'Gentle theater games building physical confidence and spontaneity',
        'Closing creative showcase shared with families'
      ]
    },
    sobreExperiencia: {
      es: [
        'No todo lo que siente un niño o adolescente puede explicarse con palabras en una entrevista tradicional. Muchas tensiones escolares, miedos o tristeza encuentran su mejor vía de desahogo a través del color, la textura y la dramatización lúdica.',
        'Combinamos técnicas de Arteterapia (pintura libre guiada, collage emocional y moldeado táctil) con ejercicios suaves de Teatro Terapéutico e improvisación grupal que liberan rigidez corporal y fortalecen la seguridad al interactuar.',
        'Al no evaluar destreza técnica ni buscar obras "bonitas", incluso participantes perfeccionistas o temerosos al error descubren el placer de crear sin miedo al juicio.',
        'Incluye todos los materiales en cada sesión presencial en Villa El Salvador (Lima) y culmina en una muestra creativa compartida con papá y mamá.'
      ],
      en: [
        'Feelings that are hard to put into words often surface naturally through color, clay, and movement.',
        'By uniting Expressive Art Therapy and gentle Psychodrama theater games, kids and teens release academic stress, overcome perfectionism, and discover joyful spontaneity.',
        'Because there is zero artistic critique, shy or self-critical participants quickly relax and enjoy creating alongside supportive peers.',
        'All art supplies are included at our Villa El Salvador clinic, culminating in a warm family mini-showcase.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Sesión 01', hora: '90 min', titulo: 'Color y Descarga Emocional', desc: 'Pintura expresiva con música para conectar emociones con trazos libres sin perfeccionismo.' },
        { fase: 'Sesión 02', hora: '90 min', titulo: 'Escultura y Regulación Táctil', desc: 'Moldeado en arcilla para transformar tensión en formas concretas y calma sensorial.' },
        { fase: 'Sesión 03', hora: '90 min', titulo: 'Juego Escénico y Voz Propia', desc: 'Dinámicas teatrales cooperativas de expresión facial, movimiento y escucha grupal.' },
        { fase: 'Sesión 04', hora: '90 min', titulo: 'Galería Viva y Cierre Familiar', desc: 'Presentación de creaciones ante las familias y entrega de constancia creativa.' }
      ],
      en: [
        { fase: 'Session 01', hora: '90 min', titulo: 'Color & Emotional Release', desc: 'Music-guided expressive painting freeing creative flow without judgment.' },
        { fase: 'Session 02', hora: '90 min', titulo: 'Clay & Sensory Grounding', desc: 'Tactile sculpting to channel stress into calm focus.' },
        { fase: 'Session 03', hora: '90 min', titulo: 'Theater Play & Expression', desc: 'Cooperative movement, voice games, and playful storytelling.' },
        { fase: 'Session 04', hora: '90 min', titulo: 'Family Showcase', desc: 'Celebrate participants’ artwork together with parents.' }
      ]
    },
    noIncluye: {
      es: [
        'Clases académicas de dibujo realista o preparación artística para bellas artes.',
        'Psicoterapia clínica individual profunda.'
      ],
      en: [
        'Academic fine-arts technique training.',
        'Individual clinical psychotherapy.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Mi hijo necesita saber dibujar o haber hecho teatro antes?', a: 'Para nada; este es un taller psicológico expresivo, no evaluamos técnica artística sino el disfrute y la liberación emocional en grupo.' },
        { q: '¿Debemos llevar pinceles, cartulinas o materiales desde casa?', a: 'No es necesario, todos los materiales artísticos están 100% incluidos en la tarifa.' },
        { q: '¿Qué ropa recomiendan llevar?', a: 'Ropa cómoda que no importe manchar un poco (también facilitamos mandiles protectores).' }
      ],
      en: [
        { q: 'Does my child need prior drawing or acting experience?', a: 'Not at all! Zero technical skill is required—the focus is purely on emotional expression.' },
        { q: 'Do we need to bring art supplies?', a: 'No, all paints, paper, clay, and protective smocks are fully included.' },
        { q: 'What should participants wear?', a: 'Comfortable everyday clothes suitable for creative movement.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Taller Arteterapia para Niños Lima | Consultorio América Peru',
        descripcion: 'Taller de pintura, arcilla y teatro en Lima para niños y adolescentes. Libera el estrés escolar, despierta su creatividad jugando y gana seguridad emocional.',
        keywords: 'arteterapia ninos lima, taller pintura teatro ninos, liberar estres infantil peru, taller creativo ninos lima, consultorio america peru'
      },
      en: {
        titulo: 'Kids Art Therapy Workshop in Lima | Consultorio América Peru',
        descripcion: 'Creative painting, clay, and theater workshop in Lima for kids and teens. Helps release school stress, explore emotions playfully, and build self-confidence.',
        keywords: 'art therapy kids lima, kids theater workshop peru, creative therapy lima, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'taller-liderazgo-oratoria',
    servicioId: '50021',
    servicioIds: { es: '50021', en: '50022' },
    slug: 'taller-liderazgo-oratoria',
    servicioLang: 'srv_taller-liderazgo-oratoria',
    tipo: 'taller',
    orden: 11,
    pin: false,
    estado: 'publicado',
    precioPEN: 50,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-microphone-lines',
    tagClase: 'badge-serenidad',
    imagen: '/imgwii/talleres/taller-liderazgo-oratoria.webp',
    galeria: [
      { src: '/imgwii/talleres/taller-liderazgo-oratoria.webp', alt: 'Taller de oratoria, liderazgo y habilidades blandas juveniles' },
      { src: '/imgwii/eventos/03-auditorio-4x3.webp', alt: 'Entrenamiento real de exposición en público y lenguaje corporal' },
      { src: '/imgwii/taller-bienestar.webp', alt: 'Dinámicas de comunicación y liderazgo empático' }
    ],
    horarios: ['10:30', '16:30', '18:00', '19:30'],
    paquetes: [
      { id: 'sesion-taller', label: { es: 'Inscripción por Sesión', en: 'Per Session' }, sesiones: 1, precioPEN: 50 }
    ],
    nombre: { es: 'Taller de Oratoria, Liderazgo y Habilidades Blandas', en: 'Public Speaking, Leadership & Soft Skills Workshop' },
    tituloLargo: {
      es: 'Taller de Oratoria y Liderazgo Juvenil en Lima y Online: Seguridad al Exponer',
      en: 'Youth Public Speaking, Leadership & Soft Skills Workshop in Lima & Online'
    },
    descripcion: {
      es: 'Supera el pánico escénico al exponer en colegio o universidad, proyecta voz clara y entrena postura segura y liderazgo empático en equipo.',
      en: 'Overcome stage fright for school or university presentations, project your voice, and develop empathetic team leadership.'
    },
    duracion: { es: '4 Sesiones (90 min c/u)', en: '4 Sessions (90 mins each)' },
    enfoque: { es: 'Comunicación Asertiva & Liderazgo Juvenil', en: 'Assertive Communication & Youth Leadership' },
    publico: { es: 'Adolescentes y Jóvenes', en: 'Teens & Young Adults' },
    modalidad: { es: 'Presencial y Online', en: 'In-Person & Online' },
    badge: { es: 'Liderazgo', en: 'Leadership' },
    badgeIzq: { es: 'Práctica en Vivo', en: 'Live Practice' },
    badgeDer: { es: 'Certificado', en: 'Certificate' },
    garantias: {
      es: [
        'Manejo psicológico real del nerviosismo y mente en blanco antes de hablar',
        'Técnicas de respiración diafragmática, dicción y proyección vocal',
        'Estructura rápida para exposiciones escolares, universitarias o entrevistas',
        'Certificado oficial de participación al culminar las 4 sesiones'
      ],
      en: [
        'Clinical techniques to overcome stage anxiety and blank-mind freezes',
        'Vocal projection, pacing, and confident body-language coaching',
        'Clear speech frameworks for class talks, debates, and interviews',
        'Official participation certificate after 4 completed sessions'
      ]
    },
    sobreExperiencia: {
      es: [
        'A diferencia de cursos puramente escénicos, nuestro enfoque psicológico atiende primero la raíz del miedo a hablar en público: el temor al ridículo, la aceleración cardíaca y el bloqueo mental al sentir miradas.',
        'Combinamos regulación fisiológica de la ansiedad escénica con herramientas prácticas de organización de ideas (apertura impactante, desarrollo claro en 3 puntos y cierre memorable) para exposiciones escolares, sustentaciones universitarias y entrevistas.',
        'Además, entrenamos habilidades blandas hoy decisivas: liderazgo empático, delegación de tareas en grupo, escucha de distintos puntos de vista y lenguaje corporal seguro.',
        'Disponible presencialmente en Villa El Salvador (Lima) y en grupos interactivos por Google Meet, otorgando certificado de participación.'
      ],
      en: [
        'Unlike generic speaking classes, our psychology-led program first addresses stage anxiety—racing heartbeat, fear of judgment, and losing your train of thought.',
        'Participants master breathing resets alongside crisp speech structuring (strong opening, 3-point body, memorable closing) for academic talks and interviews.',
        'Interactive leadership games cultivate teamwork, empathetic influence, and composed body language.',
        'Certificate awarded upon finishing all 4 in-person or Google Meet sessions.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Sesión 01', hora: '90 min', titulo: 'Calma Escénica y Voz', desc: 'Regulación física de nervios previos, respiración diafragmática y volumen claro.' },
        { fase: 'Sesión 02', hora: '90 min', titulo: 'Estructura de Discurso Rápido', desc: 'Organizar exposiciones claras en pocos minutos sin leer diapositivas palabra por palabra.' },
        { fase: 'Sesión 03', hora: '90 min', titulo: 'Postura y Liderazgo Empático', desc: 'Lenguaje corporal seguro, contacto visual, trabajo colaborativo y manejo de preguntas.' },
        { fase: 'Sesión 04', hora: '90 min', titulo: 'Exposición Final y Certificado', desc: 'Presentación breve en vivo con retroalimentación positiva constructiva y constancia.' }
      ],
      en: [
        { fase: 'Session 01', hora: '90 min', titulo: 'Stage Calm & Voice', desc: 'Calm stage nerves and project clearly with steady breathing.' },
        { fase: 'Session 02', hora: '90 min', titulo: 'Speech Structure', desc: 'Open, organize, and close presentations naturally without reading slides.' },
        { fase: 'Session 03', hora: '90 min', titulo: 'Body Language & Leadership', desc: 'Confident eye contact, empathetic teamwork, and handling Q&A.' },
        { fase: 'Session 04', hora: '90 min', titulo: 'Final Talk & Certificate', desc: 'Live mini-speech with constructive feedback and certificate.' }
      ]
    },
    noIncluye: {
      es: [
        'Tratamiento fonoaudiológico clínico de disfonías orgánicas o tartamudez severa.',
        'Psicoterapia individual para fobia social generalizada severa.'
      ],
      en: [
        'Medical voice pathology rehabilitation.',
        'One-on-one therapy for severe generalized social anxiety disorder.'
      ]
    },
    faqs: {
      es: [
        { q: '¿Entregan certificado al terminar el taller?', a: 'Sí, al asistir al módulo completo de 4 sesiones entregamos constancia oficial digital/impresa de participación.' },
        { q: '¿Es solo teoría o los chicos hablan desde el primer día?', a: 'Es 80% práctico y progresivo; desde la primera sesión realizan retos breves de 1 minuto en un ambiente amigable y seguro.' },
        { q: '¿Sirve para exposiciones universitarias o entrevistas de trabajo?', a: 'Sí, los grupos juveniles (16-24 años) entrenan específicamente presentaciones de carrera, defensas breves y respuestas en entrevistas.' }
      ],
      en: [
        { q: 'Do participants receive a certificate?', a: 'Yes, an official completion certificate is issued after the 4-session module.' },
        { q: 'Is it hands-on from session one?', a: 'Yes, 80% interactive live speaking exercises in an encouraging small-group setting.' },
        { q: 'Is it useful for college talks and job interviews?', a: 'Yes, young adult cohorts focus on academic presentations and confident interview delivery.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Oratoria y Liderazgo Juvenil Lima | Consultorio América Peru',
        descripcion: 'Taller en Lima y atención online para vencer el miedo a hablar en público, exponer con voz segura en clase y entrenar tu liderazgo desde joven en tu colegio.',
        keywords: 'curso oratoria adolescentes lima, perder miedo hablar en publico, liderazgo juvenil peru, exponer sin nervios online, consultorio america peru'
      },
      en: {
        titulo: 'Youth Public Speaking Lima & Online | Consultorio América Peru',
        descripcion: 'Workshop in Lima and online helping teens beat stage fright, speak clearly during school presentations, and practice confident leadership from a young age.',
        keywords: 'teen public speaking lima, overcome stage fright peru, youth leadership workshop, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  },

  {
    id: 'taller-orientacion-vocacional',
    servicioId: '50023',
    servicioIds: { es: '50023', en: '50024' },
    slug: 'taller-orientacion-vocacional',
    servicioLang: 'srv_taller-orientacion-vocacional',
    tipo: 'taller',
    orden: 12,
    pin: false,
    estado: 'publicado',
    precioPEN: 100,
    rating: 5.0,
    resenasQ: 0,
    badgeIcon: 'fa-solid fa-graduation-cap',
    tagClase: 'badge-oro',
    imagen: '/imgwii/talleres/taller-orientacion-vocacional.webp',
    galeria: [
      { src: '/imgwii/talleres/taller-orientacion-vocacional.webp', alt: 'Orientación vocacional con tests psicométricos para escolares y jóvenes' },
      { src: '/imgwii/terapia-online-laptop.webp', alt: 'Evaluación vocacional online o presencial con informe de carreras' },
      { src: '/imgwii/terapeuta-notas.webp', alt: 'Informe personalizado con top de carreras afines y sesión con padres' }
    ],
    horarios: ['09:00', '10:30', '15:00', '16:30', '18:00'],
    paquetes: [
      { id: 'modulo-voc', label: { es: 'Módulo Completo (2 Sesiones + Tests + Informe)', en: 'Full Module (2 Sessions + Tests + Report)' }, sesiones: 1, precioPEN: 100 }
    ],
    nombre: { es: 'Taller de Orientación Vocacional y Proyecto de Vida', en: 'Vocational Guidance & Life Project Workshop' },
    tituloLargo: {
      es: 'Orientación Vocacional y Test de Carreras en Lima y Online: Informe + Sesión con Padres',
      en: 'Vocational Guidance & Career Psychometric Testing in Lima & Online'
    },
    descripcion: {
      es: 'Evaluación psicopedagógica integral de aptitudes, intereses profesionales y personalidad para elegir carrera universitaria o técnica con seguridad y trazar proyecto de vida.',
      en: 'Comprehensive vocational testing of aptitudes, career interests, and personality to select the ideal university major and actionable life roadmap.'
    },
    duracion: { es: 'Módulo Completo (2 Sesiones + Test)', en: 'Full Module (2 Sessions + Tests)' },
    enfoque: { es: 'Psicología Vocacional & Proyecto de Vida', en: 'Vocational Psychology & Life Planning' },
    publico: { es: 'Escolares y Jóvenes', en: 'High School Students & Youth' },
    modalidad: { es: 'Presencial y Online', en: 'In-Person & Online' },
    badge: { es: 'Evaluación Integral', en: 'Full Assessment' },
    badgeIzq: { es: '2 Sesiones + Tests', en: '2 Sessions + Tests' },
    badgeDer: { es: 'Informe Carreras', en: 'Career Report' },
    garantias: {
      es: [
        'Batería estandarizada de aptitudes cognitivas, intereses vocacionales y personalidad',
        'Informe escrito personalizado con Top 3 a 5 carreras universitarias o técnicas afines',
        'Análisis realista de mallas curriculares, campo laboral y hábitos de estudio',
        'Sesión de devolución conjunta con padres e hijos sin presiones externas'
      ],
      en: [
        'Standardized psychometric battery covering interests, aptitudes, and personality',
        'Written career profile highlighting top 3–5 matching degrees or technical fields',
        'Practical curriculum comparison and study habits roadmap',
        'Joint parent-student feedback session fostering pressure-free alignment'
      ]
    },
    sobreExperiencia: {
      es: [
        'Elegir carrera profesional presionado por el qué dirán, la moda o las dudas del último año escolar suele derivar en desmotivación y cambios costosos en los primeros ciclos universitarios.',
        'Nuestra Orientación Vocacional va mucho más allá de un cuestionario gratuito en línea: aplicamos pruebas psicométricas validadas que cruzan cuatro pilares —intereses genuinos, aptitudes reales, rasgos de personalidad y expectativas del proyecto de vida.',
        'Analizamos junto al estudiante las opciones académicas más compatibles en universidades o institutos del Perú y el extranjero, aclarando mitos sobre campo laboral y habilidades clave requeridas.',
        'Finalizamos con un Informe Vocacional detallado firmado con respaldo C.Ps.P. N° 49425 y una sesión de devolución amigable junto a los padres para apoyar la decisión con serenidad.'
      ],
      en: [
        'Choosing a university major under pressure or rushing based on online quizzes often leads to burnout and costly degree changes.',
        'Our Vocational Guidance combines validated psychometric testing across four pillars: genuine interests, cognitive aptitudes, personality fit, and life values.',
        'We compare curricula and real career pathways across 3–5 tailored degree fields, clarifying myths and readiness habits.',
        'Concludes with a formal career report and a constructive joint feedback session for student and parents.'
      ]
    },
    proceso: {
      es: [
        { fase: 'Paso 01', hora: 'Sesión 1', titulo: 'Entrevista Vocacional Inicial', desc: 'Exploramos gustos académicos, hobbies, fortalezas percibidas, dudas y proyecto de vida.' },
        { fase: 'Paso 02', hora: 'Batería', titulo: 'Tests Psicométricos Estandarizados', desc: 'Medimos áreas vocacionales, aptitudes mentales y estilo de personalidad académica.' },
        { fase: 'Paso 03', hora: 'Análisis', titulo: 'Mapeo de Top Carreras y Mallas', desc: 'Contrastamos las 3 a 5 opciones profesionales más afines junto al entorno laboral actual.' },
        { fase: 'Paso 04', hora: 'Sesión 2', titulo: 'Entrega de Informe y Diálogo Familiar', desc: 'Devolución con estudiante y padres entregando el reporte escrito y plan post-escolar.' }
      ],
      en: [
        { fase: 'Step 01', hora: 'Session 1', titulo: 'Vocational Discovery Intake', desc: 'Explore academic strengths, favorite subjects, doubts, and future goals.' },
        { fase: 'Step 02', hora: 'Testing', titulo: 'Psychometric Battery', desc: 'Evaluate career interest profiles, cognitive aptitudes, and personality.' },
        { fase: 'Step 03', hora: 'Matching', titulo: 'Top Career Comparison', desc: 'Compare 3–5 matching university/technical tracks and curricula.' },
        { fase: 'Step 04', hora: 'Session 2', titulo: 'Report & Parent Feedback', desc: 'Deliver written report and align next steps calmly with parents.' }
      ]
    },
    noIncluye: {
      es: [
        'Trámites de inscripción, admisión o pago de matrícula en centros de estudio.',
        'Preparación académica preuniversitaria de materias escolares.'
      ],
      en: [
        'University application filing or admission fees.',
        'Academic entrance exam subject tutoring.'
      ]
    },
    faqs: {
      es: [
        { q: '¿En qué grado del colegio o momento es ideal llevar Orientación Vocacional?', a: 'Es ideal en 4° y 5° de secundaria para llegar seguro a la postulación; también atendemos con mucho éxito a jóvenes recién egresados o que dudan de su carrera actual.' },
        { q: '¿Pueden hacerlo por Google Meet si vivimos fuera de Villa El Salvador o en provincia?', a: 'Sí, toda la aplicación guiada de tests, entrevistas y la sesión de devolución con los padres funcionan perfectamente presencial u online.' },
        { q: '¿El precio de S/ 100 ya incluye las 2 sesiones, los tests y el informe?', a: 'Sí, el módulo completo de Orientación Vocacional (S/ 100) cubre entrevistas, batería psicométrica, informe de carreras y sesión final.' }
      ],
      en: [
        { q: 'When is the best stage to take Vocational Guidance?', a: 'Ideal during the last two years of high school or for recent graduates considering a major change.' },
        { q: 'Can we complete the entire module online via Google Meet?', a: 'Yes, psychometric application, interviews, report delivery, and parent feedback work seamlessly online or in-person.' },
        { q: 'Does S/ 100 cover the full battery and written report?', a: 'Yes, the complete module fee covers interviews, testing, career report, and final parent feedback.' }
      ]
    },
    seo: {
      es: {
        titulo: 'Orientación Vocacional Lima Online | Consultorio América Peru',
        descripcion: 'Ayudamos a tu hijo en Lima y online a elegir su carrera universitaria o técnica con tests vocacionales, resultados claros y guía cercana para los padres hoy.',
        keywords: 'orientacion vocacional lima, test vocacional carreras peru, elegir carrera colegio lima, orientacion vocacional online, consultorio america peru'
      },
      en: {
        titulo: 'Vocational Career Test Lima Online | Consultorio América Peru',
        descripcion: 'Help your teen in Lima and online choose the right college or technical career path with clear vocational testing, honest guidance, and parent feedback now.',
        keywords: 'vocational test lima, choose college career peru, career guidance teens lima, consultorio america peru'
      }
    },
    publicado: '2026/10/01',
    userId: '',
    creado: '2026-10-01T10:00:00Z',
    actualizado: '2026-12-14T13:30:00Z'
  }
];

export default serviciosSemilla;
