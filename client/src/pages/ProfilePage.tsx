import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";

// Available cities with their coordinates
const AVAILABLE_CITIES = [
  { name: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
  { name: "Boston", coordinates: { lat: 42.3601, lng: -71.0589 } },
  { name: "Philadelphia", coordinates: { lat: 39.9526, lng: -75.1652 } },
  { name: "Baltimore", coordinates: { lat: 39.2904, lng: -76.6122 } },
  { name: "Cleveland", coordinates: { lat: 41.4993, lng: -81.6944 } },
  { name: "Chicago", coordinates: { lat: 41.8781, lng: -87.6298 } },
  { name: "Rochester", coordinates: { lat: 44.0121, lng: -92.4802 } },
  { name: "Nashville", coordinates: { lat: 36.1627, lng: -86.7816 } },
  { name: "Houston", coordinates: { lat: 29.7604, lng: -95.3698 } },
  { name: "Miami", coordinates: { lat: 25.7617, lng: -80.1918 } },
  { name: "Denver", coordinates: { lat: 39.7392, lng: -104.9903 } },
  { name: "Seattle", coordinates: { lat: 47.6062, lng: -122.3321 } },
  { name: "San Francisco", coordinates: { lat: 37.7749, lng: -122.4194 } },
  { name: "Los Angeles", coordinates: { lat: 34.0522, lng: -118.2437 } },
];

const MEDICAL_SPECIALTIES = [
  "Critical Care",
  "Emergency",
  "Surgery",
  "Pediatrics",
  "Cardiology",
  "Oncology",
  "Labor & Delivery",
  "Neurology",
  "Trauma",
  "General Medicine",
  "Anesthesia",
  "Orthopedics"
];

// Update shift types to match database values
const SHIFT_TYPES = ["all", "day", "night", "swing", "on_call", "rotating"] as const;
type ShiftType = typeof SHIFT_TYPES[number];

const profileSchema = z.object({
  username: z.string().min(1, "Username is required"),
  email: z.string().min(1, "Email is required").email("Invalid email"),
  fullName: z.string().min(1, "Full name is required"),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(4, "Password must be at least 4 characters").optional(),
  specialties: z.array(z.string()),
  yearsOfExperience: z.coerce.number().min(0, "Years of experience must be 0 or greater"),
  certifications: z.array(z.string()),
  defaultLocationName: z.string().min(1, "Please select a default location"),
  defaultRadius: z.coerce.number().min(1, "Radius must be at least 1 mile").default(50),
  preferredShiftType: z.enum(SHIFT_TYPES).default("all"),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

function getShiftTypeLabel(type: string) {
  if (type === "all") return "All Types";
  if (type === "on_call") return "Call";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export default function ProfilePage() {
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      fullName: "",
      specialties: [],
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
      preferredShiftType: "all",
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        username: user.username,
        email: user.email || "",
        fullName: user.fullName || "",
        specialties: user.specialties || [],
        yearsOfExperience: user.yearsOfExperience || 0,
        certifications: user.certifications || [],
        defaultLocationName: user.defaultLocationName || "",
        defaultRadius: user.defaultRadius || 50,
        preferredShiftType: (user.preferredShiftType as ShiftType) || "all",
      });
    }
  }, [user, form]);

  const updateProfile = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      // Find the selected city coordinates
      const selectedCity = AVAILABLE_CITIES.find(city => city.name === values.defaultLocationName);
      const defaultLocation = selectedCity ? selectedCity.coordinates : null;

      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          defaultLocation,
          specialties: values.specialties || [], // Ensure specialties is always an array
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user"] });
      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to update profile",
      });
    },
  });

  const onSubmit = (values: ProfileFormValues) => {
    updateProfile.mutate(values);
  };

  if (!user) return null;

  return (
    <div className="container max-w-2xl mx-auto py-8 px-4">
      <Card>
        <CardHeader>
          <CardTitle>Profile Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input {...field} disabled />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="yearsOfExperience"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Years of Experience</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min="0" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="specialties"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Medical Specialties</FormLabel>
                    <div className="grid grid-cols-2 gap-4">
                      {MEDICAL_SPECIALTIES.map((specialty) => (
                        <FormField
                          key={specialty}
                          control={form.control}
                          name="specialties"
                          render={({ field }) => (
                            <FormItem className="flex items-center space-x-2">
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes(specialty)}
                                  onCheckedChange={(checked) => {
                                    const current = field.value || [];
                                    const updated = checked
                                      ? [...current, specialty]
                                      : current.filter((value) => value !== specialty);
                                    field.onChange(updated);
                                  }}
                                />
                              </FormControl>
                              <FormLabel className="text-sm font-normal">
                                {specialty}
                              </FormLabel>
                            </FormItem>
                          )}
                        />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-4">
                <h3 className="text-lg font-medium">Work Preferences</h3>
                <FormField
                  control={form.control}
                  name="preferredShiftType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Preferred Shift Type</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select preferred shift" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {SHIFT_TYPES.map(type => (
                            <SelectItem key={type} value={type}>
                              {getShiftTypeLabel(type)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-medium">Change Password</h3>
                <FormField
                  control={form.control}
                  name="currentPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current Password</FormLabel>
                      <FormControl>
                        <Input {...field} type="password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New Password</FormLabel>
                      <FormControl>
                        <Input {...field} type="password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-medium">Location Preferences</h3>
                <FormField
                  control={form.control}
                  name="defaultLocationName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default City</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a city" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {AVAILABLE_CITIES.map((city) => (
                            <SelectItem key={city.name} value={city.name}>
                              {city.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="defaultRadius"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Search Radius (miles)</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" min="1" max="500" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Button type="submit" variant="secondary" disabled={updateProfile.isPending}>
                {updateProfile.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}