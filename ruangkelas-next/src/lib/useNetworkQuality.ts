"use client";

import { useEffect, useState } from "react";

interface NetworkInformationLike {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export interface NetworkQualityState {
  online: boolean;
  saveData: boolean;
  effectiveType: string | null;
  downlink: number | null;
  isConstrained: boolean;
}

const DEFAULT_STATE: NetworkQualityState = {
  online: true,
  saveData: false,
  effectiveType: null,
  downlink: null,
  isConstrained: false,
};

function readNetworkState(): NetworkQualityState {
  if (typeof navigator === "undefined") return DEFAULT_STATE;
  const nav = navigator as Navigator & {
    connection?: NetworkInformationLike;
    mozConnection?: NetworkInformationLike;
    webkitConnection?: NetworkInformationLike;
  };
  const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
  const effectiveType = typeof conn?.effectiveType === "string" ? conn.effectiveType : null;
  const downlink = typeof conn?.downlink === "number" && Number.isFinite(conn.downlink) ? conn.downlink : null;
  const saveData = Boolean(conn?.saveData);
  const online = typeof navigator.onLine === "boolean" ? navigator.onLine : true;
  const isConstrained =
    saveData ||
    effectiveType === "slow-2g" ||
    effectiveType === "2g" ||
    effectiveType === "3g";

  return {
    online,
    saveData,
    effectiveType,
    downlink,
    isConstrained,
  };
}

/** Tracks browser connectivity and Network Information API hints without SSR mismatch. */
export function useNetworkQuality(): NetworkQualityState {
  const [state, setState] = useState<NetworkQualityState>(DEFAULT_STATE);

  useEffect(() => {
    const sync = () => setState(readNetworkState());
    sync();

    const nav = navigator as Navigator & {
      connection?: NetworkInformationLike;
      mozConnection?: NetworkInformationLike;
      webkitConnection?: NetworkInformationLike;
    };
    const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;

    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    conn?.addEventListener?.("change", sync);

    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      conn?.removeEventListener?.("change", sync);
    };
  }, []);

  return state;
}
