import type { Metadata } from "next";
import TimeStationClient from "./time-station-client";

export const metadata: Metadata = {
  title: "Time Station | On Call Hub",
};

export default function TimeStationPage() {
  return <TimeStationClient />;
}
