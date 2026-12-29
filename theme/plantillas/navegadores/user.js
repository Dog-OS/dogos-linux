// DogOS · ajustes de Firefox. Se aplican cada vez que se abre. Lo escribe dogos-tema
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);  // permite los colores propios
user_pref("intl.locale.requested", "@idioma_firefox@");                             // el idioma elegido; cada uno es un paquete, firefox-i18n-...
user_pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);  // sin accesos de anuncios
user_pref("browser.newtabpage.activity-stream.showSponsored", false);          // sin noticias de anuncios
// Noticias y widgets tapan el paisaje de la pestaña nueva. Para volver a verlos, borra estas líneas
user_pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);
user_pref("browser.newtabpage.activity-stream.widgets.enabled", false);
