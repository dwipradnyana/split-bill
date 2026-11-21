import { BillProvider } from "@/components/bill/BillProvider";

/** Editor steps share one in-memory bill, loaded from the device. */
export default function BillLayout({ children }: LayoutProps<"/bill">) {
  return <BillProvider>{children}</BillProvider>;
}
