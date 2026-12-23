import { z } from "zod";

/* Messages par défaut de zod en français (« Too big: expected string… » sinon). */
z.config(z.locales.fr());
