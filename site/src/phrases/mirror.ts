import type { Lang } from "../i18n/index.ts";
import type { Label, Views } from "../mirror/labels.ts";

type Lines = Record<Label, string>;

/** One sentence per trait and label. {self}, {friends} and {data} are the three scores. */
export const MIRROR_LINES: Record<Lang, readonly Lines[]> = {
  en: [
    {
      blindSpot:
        "Friends say {friends}, data says {data}, you say {self}. Everyone has seen your map except you.",
      mask: "You and your data sit near {data}. Your friends say {friends}. They have you down for someone else's travels.",
      myth: "You say {self}, friends say {friends}, data says {data}. A travel legend, lovingly maintained by all.",
      consensus: "All three put you near {data}. The expedition report is approved.",
    },
    {
      blindSpot:
        "Friends say {friends}, data says {data}. You said {self}, and your favourite artists were in the room.",
      mask: "Your friends say {friends}. Your data and you know it is closer to {data}. Discreet.",
      myth: "You and your friends tell the same love story, around {self}. The data says {data} and left before the end.",
      consensus: "Everyone agrees, near {data}. Even the fan club signed.",
    },
    {
      blindSpot:
        "Friends say {friends}, data says {data}. You said {self}. They have seen your messages' timestamps.",
      mask: "Your friends say {friends}. You and your data, near {data}, let them believe it.",
      myth: "You say {self}, your friends say {friends}. The data says {data} and it was awake to check.",
      consensus: "Near {data} on every account. Your bedtime is public knowledge.",
    },
    {
      blindSpot:
        "Friends say {friends}, data says {data}. You said {self}. They have been in the car with you.",
      mask: "Your friends say {friends}. You and the data, near {data}, never let them hold the phone.",
      myth: "You and your friends agree on about {self}. The skip button remembers {data}.",
      consensus: "Near {data}, all round. Nobody was surprised, least of all the songs.",
    },
    {
      blindSpot:
        "Friends say {friends}, data says {data}. You said {self}. Your schedule is known to everyone but you.",
      mask: "Your friends say {friends}. Your data and you quietly keep to {data}.",
      myth: "You say {self}, friends say {friends}. The clock says {data}, and it is the only one that was counting.",
      consensus: "Three clocks, one time: about {data}.",
    },
    {
      blindSpot:
        "Friends say {friends}, data says {data}. You said {self}. They know the chorus by heart now.",
      mask: "Your friends say {friends}. You and your data know it is {data}. Good headphones.",
      myth: "You and your friends say about {self}. The replay count says {data}, again and again.",
      consensus: "All near {data}. You could hum it together.",
    },
    {
      blindSpot:
        "Friends say {friends}, data says {data}. You said {self}. They have met more of you than you have.",
      mask: "Your friends say {friends}. You and your data, near {data}, only showed them one side.",
      myth: "You say {self}, friends say {friends}, data says {data}. Everybody loves the character you wrote.",
      consensus: "Near {data} from every angle. One shape after all.",
    },
    {
      blindSpot:
        "Friends say {friends}, data says {data}. You said {self}. They can see when you are online.",
      mask: "Your friends say {friends}. You and your data say about {data}. You just reply slowly.",
      myth: "You and your friends settled on about {self}. The meter says {data} and it does not take breaks.",
      consensus: "Near {data}, unanimously. Even the battery agrees.",
    },
  ],
  fr: [
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}, vous {self}. Tout le monde a vu votre carte, sauf vous.",
      mask: "Vous et vos données êtes proches de {data}. Vos amis disent {friends}. Ils vous prêtent les voyages d'un autre.",
      myth: "Vous dites {self}, vos amis {friends}, vos données {data}. Une légende de voyage, entretenue avec amour.",
      consensus: "Les trois vous placent vers {data}. Le rapport d'expédition est approuvé.",
    },
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}. Vous avez dit {self}, et vos artistes préférés étaient dans la pièce.",
      mask: "Vos amis disent {friends}. Vos données et vous savez que c'est plutôt {data}. Quelle discrétion.",
      myth: "Vous et vos amis racontez la même histoire d'amour, vers {self}. Les données disent {data} et sont parties avant la fin.",
      consensus: "Tout le monde est d'accord, vers {data}. Même le fan-club a signé.",
    },
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}. Vous avez dit {self}. Ils ont vu l'heure de vos messages.",
      mask: "Vos amis disent {friends}. Vous et vos données, vers {data}, les laissez y croire.",
      myth: "Vous dites {self}, vos amis {friends}. Les données disent {data}, et elles étaient réveillées pour vérifier.",
      consensus: "Vers {data} selon tout le monde. L'heure de votre coucher est de notoriété publique.",
    },
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}. Vous avez dit {self}. Ils sont déjà montés en voiture avec vous.",
      mask: "Vos amis disent {friends}. Vous et vos données, vers {data}, ne leur prêtez jamais le téléphone.",
      myth: "Vous et vos amis dites à peu près {self}. Le bouton suivant se souvient de {data}.",
      consensus: "Vers {data}, partout. Personne n'est surpris, surtout pas les morceaux.",
    },
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}. Vous avez dit {self}. Tout le monde connaît vos horaires, sauf vous.",
      mask: "Vos amis disent {friends}. Vos données et vous vous en tenez sagement à {data}.",
      myth: "Vous dites {self}, vos amis {friends}. L'horloge dit {data}, et elle seule comptait.",
      consensus: "Trois horloges, une seule heure : environ {data}.",
    },
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}. Vous avez dit {self}. Ils connaissent le refrain par cœur.",
      mask: "Vos amis disent {friends}. Vous et vos données savez que c'est {data}. Bon casque.",
      myth: "Vous et vos amis dites à peu près {self}. Le compteur de réécoutes dit {data}, encore et encore.",
      consensus: "Tous vers {data}. Vous pourriez le fredonner ensemble.",
    },
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}. Vous avez dit {self}. Ils ont rencontré plus de vous que vous.",
      mask: "Vos amis disent {friends}. Vous et vos données, vers {data}, ne leur avez montré qu'un profil.",
      myth: "Vous dites {self}, vos amis {friends}, vos données {data}. Tout le monde adore votre personnage.",
      consensus: "Vers {data} sous tous les angles. Une seule forme, finalement.",
    },
    {
      blindSpot:
        "Vos amis disent {friends}, vos données {data}. Vous avez dit {self}. Ils voient quand vous êtes en ligne.",
      mask: "Vos amis disent {friends}. Vous et vos données dites environ {data}. Vous répondez juste lentement.",
      myth: "Vous et vos amis êtes tombés d'accord vers {self}. Le compteur dit {data}, et il ne fait pas de pause.",
      consensus: "Vers {data}, à l'unanimité. Même la batterie est d'accord.",
    },
  ],
};

export function mirrorLine(trait: number, label: Label, v: Views, lang: Lang): string {
  return MIRROR_LINES[lang][trait][label].replace(/\{(self|friends|data)\}/g, (_, key: keyof Views) =>
    String(v[key]),
  );
}
