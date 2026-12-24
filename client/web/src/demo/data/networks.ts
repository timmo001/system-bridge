import { GiB, MiB } from "./offsets";
import type { ModuleData } from "./types";

const address = (
  value: string,
  family: string,
  netmask: string | null = null,
  broadcast: string | null = null,
) => ({ address: value, family, netmask, broadcast, ptp: null });

const addresses = (last: number, mac: string) => [
  address(
    `192.0.2.${last}`,
    "AF_INET",
    "255.255.255.0",
    // The last address in the reserved range
    "192.0.2.255",
  ),
  address(`2001:db8::${last}`, "AF_INET6", "ffff:ffff:ffff:ffff::"),
  address(`00:00:5e:00:53:${mac}`, "AF_PACKET"),
];

const io = (
  received: number,
  sent: number,
  receiveRate: number,
  sendRate: number,
) => ({
  bytes_sent: sent,
  bytes_recv: received,
  packets_sent: Math.round(sent / 1340),
  packets_recv: Math.round(received / 1180),
  errin: 0,
  errout: 0,
  dropin: 0,
  dropout: 0,
  bytes_sent_rate: sendRate,
  bytes_recv_rate: receiveRate,
});

const connection = (
  fd: number,
  pid: number,
  local: number,
  remote: string,
  status = "ESTABLISHED",
  type = 1,
) => ({
  fd,
  family: 2,
  type,
  laddr: `192.0.2.10:${local}`,
  raddr: remote,
  status,
  pid,
});

export const networks: ModuleData<"networks"> = {
  connections: [
    connection(12, 1250, 9170, "", "LISTEN"),
    connection(14, 1250, 9170, "192.0.2.30:52114"),
    connection(15, 1250, 9170, "192.0.2.31:40822"),
    connection(3, 890, 22, "", "LISTEN"),
    connection(4, 3600, 22, "192.0.2.30:50218"),
    connection(88, 2400, 49152, "192.0.2.80:443"),
    connection(91, 2400, 49188, "192.0.2.80:443"),
    connection(96, 2400, 49214, "192.0.2.81:443"),
    connection(97, 2400, 49216, "192.0.2.82:443", "TIME_WAIT"),
    connection(41, 2800, 50112, "192.0.2.90:443"),
    connection(44, 2800, 50010, "192.0.2.91:50005", "ESTABLISHED", 2),
    connection(27, 3150, 51870, "192.0.2.40:8096"),
    connection(9, 1262, 53012, "192.0.2.50:873", "CLOSE_WAIT"),
  ],
  // Live updates make this the sum of the interfaces
  io: null,
  networks: [
    {
      name: "enp1s0",
      addresses: addresses(10, "01"),
      stats: {
        isup: true,
        duplex: "full",
        speed: 1000,
        mtu: 1500,
        flags: ["up", "broadcast", "running"],
      },
      io: io(18 * GiB, 3 * GiB, 1_400_000, 120_000),
      wifi: null,
    },
    {
      name: "wlan0",
      addresses: addresses(11, "02"),
      stats: {
        isup: true,
        duplex: "unknown",
        speed: 866,
        mtu: 1500,
        flags: ["up", "broadcast", "running"],
      },
      io: io(640 * MiB, 88 * MiB, 42_000, 9000),
      wifi: {
        ssid: "Example Network",
        signal: -52,
        signal_percent: 78,
        link_rate: 866,
      },
    },
    {
      name: "docker0",
      addresses: [address("00:00:5e:00:53:03", "AF_PACKET")],
      stats: {
        isup: false,
        duplex: "unknown",
        speed: 0,
        mtu: 1500,
        flags: ["broadcast"],
      },
      io: io(0, 0, 0, 0),
      wifi: null,
    },
  ],
};
