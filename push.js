self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("Vestly", {
      body: "Seu cronograma está disponível.",
      tag: "vestly-day",
      actions: [
        { action: "start", title: "Começar" },
        { action: "later", title: "Me lembra em 30 minutos" },
        { action: "plan", title: "Replanejar" },
      ],
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    clients.openWindow(
      new URL("?day=" + (e.action || "today"), self.registration.scope).href,
    ),
  );
});
