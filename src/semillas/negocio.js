// src/semillas/negocio.js
// Semilla Canónica Ligera de Negocio — Consultorio Psicológico América
import { id, linkweb } from '@wii';

const dominioLimpio = linkweb.replace(/^https?:\/\//, '').replace(/\/+$/, '');

export const negocioSemilla = {
  id: 'principal',
  appId: id,
  principal: true,
  userId: '',
  email: 'reynaga.psychologist@gmail.com',
  dominio: dominioLimpio,
  linkweb: linkweb.replace(/\/+$/, ''),
  creado: '2026-10-01T10:00:00Z',
  actualizado: '2026-10-23T20:00:00Z',
  moneda: 'PEN',
  langPrincipal: 'es',
  langs: ['es', 'en'],
  identidad: {
    nombre: {
      es: 'Consultorio Psicológico América',
      en: 'America Psychological Clinic'
    },
    nombreCorto: {
      es: 'Psicología América',
      en: 'America Psychology'
    },
    especialista: 'Lic. Sofia Reynaga Pachas',
    colegiatura: '49425',
    titulo: {
      es: 'Licenciada en Psicología',
      en: 'Licensed Psychologist'
    },
    grado: {
      es: 'Maestrista en Psicología Clínica',
      en: "Master's in Clinical Psychology"
    },
    enfoques: {
      es: 'Terapia Cognitivo-Conductual (TCC) • Terapia Contextual (ACT) • Sistémica • Humanista',
      en: 'Cognitive Behavioral Therapy (CBT) • Acceptance and Commitment Therapy (ACT) • Systemic'
    },
    bio: {
      es: 'Psicóloga clínica y colegiada por el Colegio de Psicólogos del Perú (C.Ps.P. 49425), con maestría en Psicología Clínica y formación internacional en la Universidad de São Paulo (USP).',
      en: "Clinical psychologist licensed by the College of Psychologists of Peru (C.Ps.P. 49425), with a Master's degree in Clinical Psychology and international training at Universidade de São Paulo (USP)."
    },
    lanzamientoFecha: '2020-03-15',
    logo: '/imgwii/logo.webp',
    logoFull: '/imgwii/logo_full.webp',
    imagenSede: '/imgwii/hero/psicologa-sofia-reynaga.webp'
  },
  contacto: {
    celular: '+51 960 332 958',
    celularSecundario: '+51 960 332 958',
    celularPersonal: '',
    telefonoFijo: '',
    whatsapp: '51960332958',
    email: 'reynaga.psychologist@gmail.com',
    emailPacientes: '',
    horario: {
      es: 'Lunes a Sábado: 8:00 a.m. a 8:00 p.m. (Previa Cita)',
      en: 'Monday to Saturday: 8:00 a.m. to 8:00 p.m. (By Appointment)'
    }
  },
  horarios: {
    semana: { abre: '08:00', cierra: '20:00' },
    sabado: { abre: '08:00', cierra: '20:00' }
  },
  ubicacion: {
    direccion: 'Av. 3 de Octubre con Micaela Bastidas - RUTA B / Sector 3, Grupo 26, Lote comercial 7',
    referencia: 'Frente a Paradero 3 de Octubre',
    distrito: 'Villa El Salvador',
    ciudad: 'Lima',
    pais: 'PE',
    codigoPostal: '15834',
    mapsUrl: 'https://maps.app.goo.gl/g7MFEUi8B6xpSjpn8',
    coordenadas: { lat: -12.2084, lng: -76.9387 }
  },
  sedes: [
    {
      id: 'lima',
      nombre: {
        es: 'Consultorio Presencial en Lima',
        en: 'In-Person Clinic in Lima'
      },
      distrito: 'Villa El Salvador',
      ciudad: 'Lima',
      pais: 'PE',
      modalidad: 'Presencial',
      direccion: 'Av. 3 de Octubre con Micaela Bastidas - RUTA B / Sector 3, Grupo 26, Lote comercial 7',
      referencia: 'Frente a Paradero 3 de Octubre',
      atencion: {
        es: 'Lunes a Sábado: 8:00 a.m. a 8:00 p.m. (Previa Cita)',
        en: 'Monday to Saturday: 8:00 a.m. to 8:00 p.m. (By Appointment)'
      },
      mapsUrl: 'https://maps.app.goo.gl/g7MFEUi8B6xpSjpn8',
      coordenadas: { lat: -12.2084, lng: -76.9387 },
      tag: {
        es: 'Sede Presencial Lima',
        en: 'In-Person Lima Clinic'
      },
      activo: true
    },
    {
      id: 'online',
      nombre: {
        es: 'Atención Psicológica Online (Google Meet & Teams)',
        en: 'Online Psychological Consultation (Google Meet & Teams)'
      },
      distrito: 'Online',
      ciudad: 'Lima',
      pais: 'PE',
      modalidad: 'Virtual',
      direccion: {
        es: 'Sesión Virtual HD vía Google Meet o Microsoft Teams',
        en: 'HD Virtual Session via Google Meet or Microsoft Teams'
      },
      referencia: {
        es: 'Enlace privado y confidencial enviado tras confirmación de cita',
        en: 'Private & confidential link sent upon appointment confirmation'
      },
      atencion: {
        es: 'Horarios Flexibles (Lunes a Sábado de 8:00 a.m. a 9:00 p.m.)',
        en: 'Flexible Hours (Monday to Saturday 8:00 a.m. to 9:00 p.m.)'
      },
      mapsUrl: '',
      coordenadas: { lat: 0, lng: 0 },
      tag: {
        es: 'Google Meet & Teams',
        en: 'Google Meet & Teams'
      },
      activo: true
    }
  ],
  metricas: {
    pacientes: '+450',
    colegiatura: '49425',
    years: '6+',
    confidencialidad: '100%',
    satisfaccion: '98%'
  },
  hero: {
    titulo: {
      es: '¿Sientes que el estrés o la ansiedad te sobrepasan?',
      en: 'Do you feel overwhelmed by stress or anxiety?'
    },
    subtitulo: {
      es: 'Un espacio clínico seguro, confidencial y sin juicios para comprender lo que sientes, recuperar la calma y construir herramientas prácticas basadas en evidencia científica con calidez humana.',
      en: 'A safe, confidential and non-judgmental clinical space to understand what you feel, restore calm and build evidence-based practical tools with human warmth.'
    },
    badge: {
      es: 'ESPACIO SEGURO Y CONFIDENCIAL',
      en: 'SAFE & CONFIDENTIAL SPACE'
    },
    imgHero: '/imgwii/hero.webp',
    driverTitulo: {
      es: 'Primera Consulta y Evaluación',
      en: 'First Consultation & Clinical Assessment'
    },
    driverDesc: {
      es: 'Sesión individual de 50 min presencial u online',
      en: '50 min individual session in-person or online'
    },
    driverPrecio: 85
  },
  redes: {
    whatsapp: 'https://wa.me/51960332958',
    instagram: 'https://instagram.com/psicologiaamerica',
    facebook: 'https://facebook.com/psicologiaamerica',
    tiktok: 'https://tiktok.com/@psicologiaamerica',
    linkedin: 'https://linkedin.com/in/sofia-reynaga'
  },
  seo: {
    titulo: {
      es: 'Consultorio Psicología América en Lima y Online | Terapia para Ansiedad, Parejas y Evaluación',
      en: 'Consultorio Psicología América in Lima & Online | Psychotherapy, Anxiety & Couples'
    },
    descripcion: {
      es: 'Consultorio Psicología América para tu atención con la Lic. Sofia Reynaga Pachas, egresada y colegiada C.Ps.P. 49425. Atención personalizada y especializada en Lima y Online para ansiedad, terapia de pareja y evaluación psicológica.',
      en: 'Consultorio Psicología América for personalized clinical care with Lic. Sofia Reynaga Pachas, licensed C.Ps.P. 49425. Specialized attention in Lima and Online for anxiety, couples therapy and psychological assessment.'
    },
    keywords: {
      es: [
        'consultorio psicologia america',
        'consultorio america peru',
        'psicologo en lima',
        'psicologia online peru',
        'consultorio psicologico lima',
        'terapia psicologica online',
        'terapia de pareja lima',
        'psicologo para ansiedad lima',
        'evaluacion psicologica clinica',
        'lic sofia reynaga',
        'cpsp 49425'
      ],
      en: [
        'consultorio psicologia america',
        'consultorio america peru',
        'psychologist in lima peru',
        'online therapy peru',
        'couples therapy lima',
        'psychotherapy for anxiety lima',
        'clinical psychologist lima'
      ]
    },
    imagen: {
      url: '/imgwii/psicologa-sofia-reynaga.webp',
      width: 1200,
      height: 630,
      type: 'image/webp',
      alt: 'Consultorio Psicología América - Lic. Sofía Reynaga en Lima y Online',
      caption: 'Atención psicológica profesional en Lima y sesiones virtuales'
    }
  },
  serviciosAjustes: {
    whatsappOverride: '',
    horariosDefecto: ['09:00', '10:30', '12:00', '15:00', '16:30', '18:00', '19:30'],
    mostrarVerDetalle: true,
    mostrarAgendarDirecto: true,
    idiomas: {
      es: {
        btnVerDetalle: 'Ver detalle',
        btnAgendar: 'Agendar',
        btnWhatsapp: 'Consultar por WhatsApp',
        waPlantillaCard: 'Hola Lic. Sofía, deseo consultar sobre "{servicio}" ({precio}).',
        waPlantillaDetalle: 'Hola Lic. Sofía, quiero agendar "{servicio}" | Modalidad: {modalidad} | Opción: {opcion} | Ref: {total}',
        notaEtica: 'Atención regida por secreto profesional (C.Ps.P. 49425). Reprogramaciones sin costo hasta 24h antes.',
        garantias: [
          'Espacio seguro y 100% confidencial',
          'Psicóloga colegiada y habilitada (C.Ps.P. 49425)',
          'Atención puntual presencial u online por Google Meet'
        ]
      },
      en: {
        btnVerDetalle: 'View details',
        btnAgendar: 'Book',
        btnWhatsapp: 'Ask on WhatsApp',
        waPlantillaCard: 'Hello Lic. Sofia, I would like info about "{servicio}" ({precio}).',
        waPlantillaDetalle: 'Hello Lic. Sofia, I want to book "{servicio}" | Modality: {modalidad} | Option: {opcion} | Est: {total}',
        notaEtica: 'Protected by professional clinical confidentiality (C.Ps.P. 49425). Free rescheduling up to 24h in advance.',
        garantias: [
          'Safe and 100% confidential clinical space',
          'Licensed clinical psychologist (C.Ps.P. 49425)',
          'Punctual care in-person or online via Google Meet'
        ]
      }
    }
  }
};

export default negocioSemilla;
