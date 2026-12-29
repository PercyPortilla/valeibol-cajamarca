import type { Metadata } from "next";
import Link from "next/link";
import { PlatformHeader } from "@/components/platform/PlatformHeader";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
  title: "Privacidad",
  description: "Información sobre el uso de datos personales y el contacto de privacidad de Caxas SportCenter.",
};

const sections = [
  { id: "datos", number: "01", title: "Información que nos brindas", paragraphs: ["Cuando solicitas una reserva podemos recibir tu nombre, número de WhatsApp y los datos de tu solicitud, como el complejo, la cancha, el deporte, la fecha y el horario. Según la solicitud, también puedes agregar un comentario o la altura de la red.", "Si utilizas una cuenta u otras funciones de la plataforma, puedes proporcionar información adicional, como tu correo electrónico o los datos que ingreses en tu perfil."] },
  { id: "uso", number: "02", title: "Para qué usamos tus datos", paragraphs: ["Utilizamos esta información para gestionar solicitudes y reservas, facilitar la coordinación con el complejo elegido, brindar atención y administrar las funciones de la plataforma.", "El número que proporcionas puede utilizarse para comunicarse contigo sobre tu solicitud o reserva. El contacto por WhatsApp se realiza de forma directa; abrir el chat no confirma una reserva por sí solo."] },
  { id: "acceso", number: "03", title: "Quién puede acceder", paragraphs: ["El complejo que elijas recibe la información necesaria para atender y administrar tu solicitud. Las personas autorizadas para gestionar la plataforma o el complejo pueden acceder a los datos según sus funciones.", "La disponibilidad pública muestra horarios y estados, sin publicar los datos personales de los clientes."] },
  { id: "servicios", number: "04", title: "Servicios que intervienen", paragraphs: ["Para que la plataforma funcione utilizamos servicios tecnológicos de alojamiento y base de datos. Servicios como WhatsApp y los mapas pueden tratar información conforme a sus propias condiciones y políticas de privacidad."] },
  { id: "tus-derechos", number: "05", title: "Tus consultas y derechos", paragraphs: ["Puedes comunicarte con nosotros para consultar sobre tus datos personales o solicitar su acceso, rectificación, cancelación u oposición, según corresponda. Revisaremos tu solicitud y podríamos necesitar verificar tu identidad antes de atenderla."] },
];

export default function PrivacyPage() {
  return (
    <div className={`platform-page ${styles.page}`}>
      <PlatformHeader premium />
      <main id="platform-main" tabIndex={-1}>
        <div className={styles.shell}>
          <nav aria-label="Migas de pan" className={styles.breadcrumb}>
            <Link href="/">Inicio</Link><span aria-hidden="true">/</span><span aria-current="page">Privacidad</span>
          </nav>

          <header className={styles.hero}>
            <div className={styles.eyebrow}><span aria-hidden="true" /> CAXAS SPORTCENTER</div>
            <h1>Tu privacidad <span>importa.</span></h1>
            <p>Queremos que sepas qué información utilizamos cuando buscas una cancha o coordinas una reserva con un complejo.</p>
          </header>

          <div className={styles.layout}>
            <aside className={styles.index} aria-label="Contenido de privacidad">
              <p>EN ESTA PÁGINA</p>
              <nav aria-label="Secciones de privacidad">
                {sections.map((section) => <a href={`#${section.id}`} key={section.id}>{section.title}<span aria-hidden="true">↗</span></a>)}
                <a href="#contacto">Contacto<span aria-hidden="true">↗</span></a>
              </nav>
            </aside>
            <div className={styles.content}>
              <div className={styles.intro}>
                <span className={styles.introIcon} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3 4.5 6v5c0 4.6 2.9 7.9 7.5 10 4.6-2.1 7.5-5.4 7.5-10V6L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
                <p>Esta información se refiere a Caxas SportCenter. Cada complejo administra sus propias reservas dentro de la plataforma.</p>
              </div>
              {sections.map((section) => (
                <section className={styles.section} id={section.id} key={section.id}>
                  <span className={styles.number}>{section.number}</span>
                  <div><h2>{section.title}</h2>{section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
                </section>
              ))}

              <section id="contacto" className={styles.contact}>
                <div className={styles.contactCopy}>
                  <span className={styles.contactLabel}>ESTAMOS PARA AYUDARTE</span>
                  <h2>¿Tienes alguna consulta?</h2>
                  <p>Si tienes preguntas sobre tus datos personales, escríbenos y cuéntanos en qué podemos ayudarte.</p>
                  <div className={styles.contactDetails}><strong>Percy Portilla</strong><span>Caxas SportCenter · Cajamarca</span><a href="tel:+51980871412">980 871 412</a></div>
                </div>
                <a className={styles.contactButton} href="https://wa.me/51980871412" target="_blank" rel="noopener noreferrer">
                  <span>Escribir por WhatsApp</span><span aria-hidden="true">↗</span>
                </a>
              </section>
              <Link className={styles.back} href="/">← Volver al inicio</Link>
            </div>
          </div>
        </div>
      </main>
      <PlatformFooter />
    </div>
  );
}
