import { LayoutDashboard, Users, BarChart3, Settings, User, UsersRound, FolderKanban, Clock, ShoppingCart, Receipt, MessageSquare } from "lucide-react";









;

export const managerMenuItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/profile", label: "Profile", icon: User },
  { href: "/dashboard/projects", label: "Projects", icon: FolderKanban },
  { href: "/dashboard/customers", label: "Customers", icon: Users },
  { href: "/dashboard/orders", label: "Orders", icon: ShoppingCart },
  {
    href: "/dashboard/testimonials",
    label: "Testimonials",
    icon: MessageSquare,
  },
  { href: "/dashboard/payments", label: "Payments", icon: Receipt },
  { href: "/dashboard/workforce", label: "Workforce", icon: UsersRound },
  { href: "/dashboard/timesheet", label: "Timesheet", icon: Clock },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];
