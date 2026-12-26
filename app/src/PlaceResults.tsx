import { t } from "./i18n.ts";
import {
  Button,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  SplitButton,
} from "@fluentui/react-components";
import { Globe16Regular, Location16Regular } from "@fluentui/react-icons";
import { number, type Place } from "./api";
import type { Country } from "./countries";

export function specimens(n: number) {
  return (
    number(n) +
    (n === 1 ? t(" Fossil", " specimen") : t(" Fossilien", " specimens"))
  );
}

export function localities(n: number) {
  return (
    number(n) +
    (n === 1 ? t(" Fundort", " locality") : t(" Fundorte", " localities"))
  );
}

export function showSpecimens(n: number) {
  const count = specimens(n);
  return t(count + " anzeigen", "Show " + count);
}

// Ein Klick führt zur Fundstelle. Nur wenn das Land weitere Treffer hat,
// ist eine zweite Auswahl sinnvoll.
export function PlaceResults({
  place,
  country,
  related,
  compact = false,
}: {
  compact?: boolean;
  place?: Place;
  country?: Country;
  related: (target: Place | string) => void;
}) {
  const appearance = compact ? "transparent" : "secondary";
  const icon = compact ? undefined : <Location16Regular />;
  if (!place) {
    if (!country) return null;
    return (
      <Button
        appearance={appearance}
        icon={compact ? undefined : <Globe16Regular />}
        onClick={() => related(country.name)}
      >
        {specimens(country.count)} in {country.name}
      </Button>
    );
  }
  const action = {
    title: t(
      "Alle Fossilien dieses Fundorts in der Sammlung öffnen",
      "Open all specimens from this locality in the collection",
    ),
    onClick: () => related(place),
    children: showSpecimens(place.count),
  };
  if (!country || country.count === place.count)
    return <Button appearance={appearance} icon={icon} {...action} />;
  return (
    <Menu positioning="below-start">
      <MenuTrigger disableButtonEnhancement>
        {(props) => (
          <SplitButton
            appearance={appearance}
            icon={icon}
            primaryActionButton={action}
            menuButton={{
              ...props,
              "aria-label": t(
                "Fossilien nach Fundort oder Land anzeigen",
                "Show specimens by locality or country",
              ),
              title: t(
                "Fundort oder Land wählen",
                "Choose locality or country",
              ),
            }}
          />
        )}
      </MenuTrigger>
      <MenuPopover className="placeChoices">
        <MenuList>
          <MenuItem
            icon={<Location16Regular />}
            secondaryContent={specimens(place.count)}
            onClick={action.onClick}
          >
            {t("Dieser Fundort", "This locality")}
          </MenuItem>
          <MenuItem
            icon={<Globe16Regular />}
            secondaryContent={specimens(country.count)}
            onClick={() => related(country.name)}
          >
            {country.name}
          </MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  );
}
