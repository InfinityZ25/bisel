/* The same page as a server of Angular's writes it: what isn't said there, nobody can draw. */
import { bootstrapApplication, type BootstrapContext } from "@angular/platform-browser";
import { provideServerRendering, renderApplication } from "@angular/platform-server";
import { config, Page } from "./page.js";

const app = (context: BootstrapContext) => bootstrapApplication(Page, { providers: [...config.providers, provideServerRendering()] }, context);
export const write = () => renderApplication(app, { document: "<!doctype html><html><body><app-root></app-root></body></html>", url: "http://localhost/", allowedHosts: ["localhost"] });
