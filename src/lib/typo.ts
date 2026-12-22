/* Typographie française : espace insécable devant « : ; ! ? » », pour qu'un signe
   ne se retrouve jamais seul en début de ligne. */
export const typo = (s: string) => s.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
