import Image from "next/image";
import icon from "@/app/icon.svg";

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 font-bold text-base tracking-tight whitespace-nowrap">
      <Image src={icon} alt="" width={36} height={36} />
      Mailbox Manager
    </span>
  );
}
