import type { Library } from "./types.ts";

export const frLibrary: Library = {
  lines: [
    {
      over: [
        "{newArtists|nouvel artiste|nouveaux artistes} sur les mois qui comptent, et {topArtistPlays|écoute|écoutes} de {topArtist}. L'expédition n'a pas quitté le camp de base.",
        "Vous avez une boussole. Elle indique {topArtist}, et elle l'a fait {topArtistPlays|fois|fois} cette année.",
      ],
      under: [
        "{newArtists|nouvel artiste|nouveaux artistes} après la période de rodage. Vous explorez en dormant et vous oubliez d'en parler.",
        "Vous vous disiez casanier, puis vous avez ramené {newArtists|nouvel artiste|nouveaux artistes}.",
      ],
      match: "Vous savez exactement jusqu'où vous allez : {newArtists|nouvel artiste|nouveaux artistes}.",
    },
    {
      over: [
        "Vos dix plus grands artistes occupent {top10Percent} % de votre temps. Le reste va à des inconnus.",
        "Vous avez juré fidélité. {artists|artiste a|artistes ont} entendu le serment.",
      ],
      under: [
        "{top10Percent} % de votre temps va à dix artistes. Ce n'est plus une habitude, c'est un bail.",
        "{topArtist} a eu {topArtistPlays|écoute|écoutes} et aimerait savoir où cela mène.",
      ],
      match: "Dix artistes, {top10Percent} % de votre temps. Une fidélité conforme à l'étiquette.",
    },
    {
      over: [
        "{nightPercent} % de votre écoute a lieu entre minuit et cinq heures. Cet oiseau se couche à l'heure.",
        "Votre heure de pointe commence à {peakHour}. L'équipe de nuit ne vous a jamais vu.",
      ],
      under: [
        "Vous disiez dormir. {nightPercent} % de votre musique passe entre minuit et cinq heures.",
        "Entre minuit et cinq heures : {nightPercent} % de votre écoute. La lune a demandé qui vous êtes.",
      ],
      match: "{nightPercent} % entre minuit et cinq heures, et vous le saviez.",
    },
    {
      over: [
        "Vous passez {skipPercent} % des morceaux. Les autres ont droit à un procès équitable.",
        "Passés : {skipPercent} %. Vous finissez les morceaux. Votre secret est éventé.",
      ],
      under: [
        "Vous passez {skipPercent} % des morceaux. Ils avaient une intro. Vous aviez à faire.",
        "{skipPercent} % des morceaux n'arrivent jamais au bout. Ils pensaient que ça se passait bien.",
      ],
      match: "{skipPercent} % de morceaux passés, comme prévu. Au moins, ils étaient prévenus.",
    },
    {
      over: [
        "Votre écoute se promène sur tout le cadran. Le rituel, c'est de ne pas en avoir.",
        "Heure de pointe : {peakHour}. Toutes les autres heures : disponibles aussi.",
      ],
      under: [
        "Vous arrivez à {peakHour} comme à un rendez-vous. Personne ne l'a pris, sauf vous.",
        "Les voisins pourraient régler leur montre sur vous. Elle indiquerait {peakHour}.",
      ],
      match: "Heure de pointe : {peakHour}. Vous connaissez votre emploi du temps.",
    },
    {
      over: [
        "Seulement {repeatPercent} % de réécoutes dans la journée. Vous savez laisser partir un morceau.",
        "Vous avez avoué tourner en boucle. Le labo a trouvé {repeatPercent} % de réécoutes et classé l'affaire.",
      ],
      under: [
        "{topTrack} : {topTrackPlays|écoute|écoutes}. Le morceau ne s'est pas encore plaint.",
        "{repeatPercent} % de réécoutes dans la journée. {topTrack} connaît le chemin.",
      ],
      match: "{topTrack}, {topTrackPlays|écoute|écoutes}. Vous le saviez, et vous avez relancé quand même.",
    },
    {
      over: [
        "{artists|artiste|artistes} en rotation, surtout pour la décoration. {topArtist} fait le travail.",
        "Beaucoup de visages, un seul favori : {topArtist}, {topArtistPlays|écoute|écoutes}.",
      ],
      under: [
        "{artists|artiste|artistes}, à parts presque égales. Personne à la fête ne sait avec qui vous êtes venu.",
        "Vous disiez être une seule personne. La liste des invités compte {artists|artiste|artistes}.",
      ],
      match: "{artists|artiste|artistes}, répartis comme vous l'aviez dit.",
    },
    {
      over: [
        "{hoursPerDay} heures par jour en tout. Il existe un bouton d'arrêt, et vous vous en servez.",
        "Vous prétendiez ne jamais décrocher. Le compteur indique {hoursPerDay} heures par jour.",
      ],
      under: [
        "{hoursPerDay} heures par jour. Le silence essaie de vous joindre.",
        "Vous disiez débrancher. Le compteur indique {hoursPerDay} heures par jour.",
      ],
      match: "{hoursPerDay} heures par jour, et aucune illusion là-dessus.",
    },
  ],
  stillHigh: [
    "Élevé, mais pas autant que vous le dites.",
    "Vous en avez beaucoup. Vous avez aussi arrondi vers le haut.",
  ],
  stillLow: [
    "Faible, mais pas autant que vous le dites.",
    "Il y en a plus que vous ne l'admettez. Pas énormément, mais plus.",
  ],
  verdicts: {
    prefix: "Diagnostic : ",
    high: [
      "vagabondage aigu",
      "adhésion avancée au fan-club",
      "exercice illégal du métier de hibou",
      "intolérance récurrente aux intros",
      "ponctualité obstinée",
      "boucle de réconfort chronique",
      "goût pluriel non résolu",
      "bouton d'arrêt introuvable",
    ],
    low: [
      "sédentarité musicale avancée",
      "statut de fan volage",
      "heure de coucher étrangement raisonnable",
      "excès de morceaux terminés",
      "effondrement total de l'emploi du temps",
      "évitement du bouton replay",
      "palais à parfum unique",
      "usage confirmé du bouton d'arrêt",
    ],
    accurate: "image de soi d'une justesse inquiétante",
  },
};
