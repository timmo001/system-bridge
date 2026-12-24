import { GiB } from "./offsets";
import type { ModuleData } from "./types";

const io = {
  bytes_sent: 3 * GiB,
  bytes_recv: 18 * GiB,
  packets_sent: 2_400_000,
  packets_recv: 9_100_000,
  errin: 0,
  errout: 0,
  dropin: 0,
  dropout: 0,
  bytes_sent_rate: 120_000,
  bytes_recv_rate: 1_400_000,
};

export const networks: ModuleData<"networks"> = {
  connections: [
    {
      fd: 12,
      family: 2,
      type: 1,
      laddr: "192.0.2.10:49152",
      raddr: "192.0.2.20:443",
      status: "ESTABLISHED",
      pid: 2001,
    },
  ],
  // Live updates make this the sum of the interfaces
  io,
  networks: [
    {
      name: "enp1s0",
      addresses: [
        {
          address: "192.0.2.10",
          family: "AF_INET",
          netmask: "255.255.255.0",
          broadcast: "192.0.2.255",
          ptp: null,
        },
        {
          address: "2001:db8::10",
          family: "AF_INET6",
          netmask: "ffff:ffff:ffff:ffff::",
          broadcast: null,
          ptp: null,
        },
        {
          address: "00:00:5e:00:53:01",
          family: "AF_PACKET",
          netmask: null,
          broadcast: null,
          ptp: null,
        },
      ],
      stats: {
        isup: true,
        duplex: "full",
        speed: 1000,
        mtu: 1500,
        flags: ["up", "broadcast", "running"],
      },
      io,
      wifi: null,
    },
  ],
};
