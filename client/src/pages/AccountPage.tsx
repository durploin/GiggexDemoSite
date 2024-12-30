import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useUser } from "@/hooks/use-user";
import { Loader2 } from "lucide-react";

export default function AccountPage() {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const accountInfo = [
    { label: "Full Name", value: user.fullName },
    { label: "Username", value: user.username },
    { label: "Email", value: user.email },
    { label: "Specialties", value: user.specialties.join(", ") },
    { label: "Years of Experience", value: `${user.yearsOfExperience} years` },
    { label: "Certifications", value: user.certifications.join(", ") },
    { label: "Preferred Shift Type", value: user.preferredShiftType },
  ];

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>My Account</CardTitle>
          <CardDescription>View and manage your account information</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {accountInfo.map(({ label, value }) => (
              <div key={label} className="flex flex-col space-y-1">
                <span className="text-sm font-medium text-muted-foreground">{label}</span>
                <span className="text-sm">{value || "Not set"}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
