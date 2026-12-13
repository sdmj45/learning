interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

let offer: InstallEvent | undefined;
export const install = $state({ available: false, installed: false });

// Le navigateur ne propose l'installation qu'une fois, très tôt : on la garde pour le bouton.
if (typeof window !== 'undefined') {
  install.installed = matchMedia('(display-mode: standalone)').matches;
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offer = event as InstallEvent;
    install.available = true;
  });
  addEventListener('appinstalled', () => (install.installed = true));
}

export async function installApp() {
  await offer?.prompt();
  offer = undefined;
  install.available = false;
}
