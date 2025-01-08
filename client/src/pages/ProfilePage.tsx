import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";

type ProfessionType = {
  id: number;
  name: string;
};

type SpecialtyType = {
  id: number;
  name: string;
  professionId: number;
};

interface SpecialtySelector {
  selectedProfessionId: number | null;
  value: number[];
  onChange: (specialtyIds: number[]) => void;
}

function SpecialtySelector({ value = [], onChange, selectedProfessionId }: SpecialtySelector) {
  const { data: specialties = [], isLoading } = useQuery<SpecialtyType[]>({
    queryKey: [`/api/professions/${selectedProfessionId}/specialties`],
    enabled: !!selectedProfessionId,
  });

  if (!selectedProfessionId) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        Please select your profession in the Basic Info tab before adding specialties.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-4 text-center">
        <Loader2 className="h-6 w-6 animate-spin mx-auto" />
      </div>
    );
  }

  const isSelected = (specialtyId: number) => value.includes(specialtyId);

  const handleToggle = (specialtyId: number) => {
    const exists = isSelected(specialtyId);
    const newValue = exists
      ? value.filter(id => id !== specialtyId)
      : [...value, specialtyId];
    onChange(newValue);
  };

  const organizeIntoColumns = (specs: SpecialtyType[]) => {
    if (!specs || specs.length === 0) return [];

    const ranges = [
      { label: "A-E", start: "A", end: "E" },
      { label: "F-I", start: "F", end: "I" },
      { label: "N-O", start: "N", end: "O" },
      { label: "P-R", start: "P", end: "R" },
      { label: "S-T", start: "S", end: "T" }
    ];

    const columns = ranges.map(range => ({
      label: range.label,
      specialties: specs.filter(specialty => {
        const firstLetter = specialty.name[0].toUpperCase();
        return firstLetter >= range.start && firstLetter <= range.end;
      }).sort((a, b) => a.name.localeCompare(b.name))
    }));

    return columns.filter(col => col.specialties.length > 0);
  };

  return (
    <div className="grid grid-cols-5 gap-4">
      {organizeIntoColumns(specialties).map(({ label, specialties }) => (
        <div key={label} className="space-y-1">
          <div className="text-xs font-semibold text-muted-foreground">{label}</div>
          {specialties.map(specialty => (
            <button
              key={specialty.id}
              type="button"
              onClick={() => handleToggle(specialty.id)}
              data-specialty-id={specialty.id}
              className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                ${isSelected(specialty.id)
                  ? "bg-primary/25 text-primary font-medium"
                  : "hover:bg-accent"
                }`}
            >
              {specialty.name}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

const PROFESSIONS = {
  1: "Nurse Practitioner",
  2: "Physician",
  3: "Physician Assistant",
  4: "Allied Health",
  5: "Registered Nurse",
  6: "Medical Technologist"
} as const;

const SHIFT_TYPES = {
  "all": "All Types",
  "day": "Day",
  "night": "Night",
  "on_call": "Call",
  "rotating": "Rotating",
  "swing": "Swing"
} as const;

const ButtonSelector = ({
  value,
  onChange,
  options,
  layout = "grid",
  multiSelect = false,
}: {
  value: string | string[] | number | number[];
  onChange: (value: string | string[] | number | number[]) => void;
  options: Record<string | number, string>;
  layout?: "grid" | "flex";
  multiSelect?: boolean;
}) => {
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    const key = button.dataset.id;
    if (!key) return;

    if (multiSelect) {
      const currentValue = Array.isArray(value) ? value : [];
      const newValue = currentValue.includes(key)
        ? currentValue.filter(v => v !== key)
        : [...currentValue, key];
      onChange(newValue);
    } else {
      onChange(key);
    }
  };

  const isSelected = (key: string | number) =>
    multiSelect
      ? Array.isArray(value) && value.includes(String(key))
      : String(value) === String(key);

  // Sort entries alphabetically by label
  const sortedEntries = Object.entries(options).sort((a, b) => a[1].localeCompare(b[1]));

  // Calculate optimal grid columns based on number of options
  const numOptions = sortedEntries.length;
  const optimalCols = Math.min(Math.ceil(Math.sqrt(numOptions) * 1.5), 6);

  return (
    <div className={`${layout === "grid" ? `grid grid-cols-${optimalCols}` : "flex flex-wrap"} gap-2`}>
      {sortedEntries.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={handleClick}
          data-id={key}
          className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
            ${isSelected(key)
              ? "bg-primary/25 text-primary font-medium"
              : "hover:bg-accent"
            }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

const profileSchema = z.object({
  username: z.string(),
  email: z.string(),
  fullName: z.string(),
  professionId: z.number(),
  specialtyIds: z.array(z.number()).default([]),
  yearsOfExperience: z.coerce.number().default(0),
  certifications: z.array(z.string()).default([]),
  defaultLocationName: z.string().optional(),
  defaultRadius: z.coerce.number().default(50),
  preferredShiftType: z.string().default('all'),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const AVAILABLE_CITIES = [
  { name: "Baltimore", coordinates: { lat: 39.2904, lng: -76.6122 } },
  { name: "Boston", coordinates: { lat: 42.3601, lng: -71.0589 } },
  { name: "Chicago", coordinates: { lat: 41.8781, lng: -87.6298 } },
  { name: "Cleveland", coordinates: { lat: 41.4993, lng: -81.6944 } },
  { name: "Denver", coordinates: { lat: 39.7392, lng: -104.9903 } },
  { name: "Houston", coordinates: { lat: 29.7604, lng: -95.3698 } },
  { name: "Los Angeles", coordinates: { lat: 34.0522, lng: -118.2437 } },
  { name: "Miami", coordinates: { lat: 25.7617, lng: -80.1918 } },
  { name: "Nashville", coordinates: { lat: 36.1627, lng: -86.7816 } },
  { name: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
  { name: "Philadelphia", coordinates: { lat: 39.9526, lng: -75.1652 } },
  { name: "Rochester", coordinates: { lat: 44.0121, lng: -92.4802 } },
  { name: "San Francisco", coordinates: { lat: 37.7749, lng: -122.4194 } },
  { name: "Seattle", coordinates: { lat: 47.6062, lng: -122.3321 } },
];

export default function ProfilePage() {
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("basic-info");

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: user?.username || "",
      email: user?.email || "",
      fullName: user?.fullName || "",
      professionId: user?.professionId || 5,
      specialtyIds: [], // Start with empty specialties
      yearsOfExperience: user?.yearsOfExperience || 0,
      certifications: user?.certifications || [],
      defaultLocationName: user?.defaultLocationName || "",
      defaultRadius: user?.defaultRadius || 50,
      preferredShiftType: user?.preferredShiftType || "all",
      currentPassword: "",
      newPassword: "",
    },
    mode: "onChange"
  });

  // Watch for profession changes to clear specialties
  const currentProfessionId = form.watch("professionId");
  useEffect(() => {
    form.setValue("specialtyIds", []);
  }, [currentProfessionId, form]);

  useEffect(() => {
    if (user) {
      form.reset({
        username: user.username,
        email: user.email || "",
        fullName: user.fullName || "",
        professionId: user.professionId || 5,
        specialtyIds: [], // Will be populated from API
        yearsOfExperience: user.yearsOfExperience || 0,
        certifications: user.certifications || [],
        defaultLocationName: user.defaultLocationName || "",
        defaultRadius: user.defaultRadius || 50,
        preferredShiftType: user.preferredShiftType || "all",
        currentPassword: "",
        newPassword: "",
      });

      if (user.specialties && user.specialties.length > 0) {
        fetchSpecialtyIds(user.specialties).then(specialtyIds => {
          if (specialtyIds.length > 0) {
            form.setValue("specialtyIds", specialtyIds);
          }
        });
      }
    }
  }, [user, form]);

  async function fetchSpecialtyIds(specialtyNames: string[]): Promise<number[]> {
    try {
      const response = await fetch('/api/specialties/ids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ names: specialtyNames }),
        credentials: 'include'
      });

      if (!response.ok) throw new Error('Failed to fetch specialty IDs');
      const data = await response.json();
      return data.specialtyIds;
    } catch (error) {
      console.error('Error fetching specialty IDs:', error);
      return [];
    }
  }

  const updateProfile = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          professionId: Number(values.professionId),
          specialtyIds: Array.isArray(values.specialtyIds)
            ? values.specialtyIds.map(id => Number(id))
            : []
        }),
        credentials: "include",
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to update profile");
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['/api/user'], data);
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({
        title: "Success",
        description: "Your profile has been successfully updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update profile",
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      await updateProfile.mutateAsync({
        ...values,
        professionId: Number(values.professionId),
        specialtyIds: Array.isArray(values.specialtyIds)
          ? values.specialtyIds.map(id => Number(id))
          : []
      });
    } catch (error) {
      console.error("Profile update error:", error);
    }
  };

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-6">
                  <TabsTrigger value="basic-info">Basic Info</TabsTrigger>
                  <TabsTrigger value="specialties">Specialties</TabsTrigger>
                  <TabsTrigger value="work-preferences">Work Preferences</TabsTrigger>
                  <TabsTrigger value="locations">Locations</TabsTrigger>
                  <TabsTrigger value="credentials">Credentials</TabsTrigger>
                  <TabsTrigger value="security">Security</TabsTrigger>
                </TabsList>

                {/* Basic Info Tab */}
                <TabsContent value="basic-info" className="space-y-4 mt-4">
                  <div className="space-y-4">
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
                      name="professionId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Profession</FormLabel>
                          <FormControl>
                            <div className="grid grid-cols-3 gap-2">
                              {Object.entries(PROFESSIONS).map(([id, name]) => (
                                <button
                                  key={id}
                                  type="button"
                                  data-profession-id={id}
                                  onClick={() => field.onChange(Number(id))}
                                  className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                                    ${field.value === Number(id)
                                      ? "bg-primary/25 text-primary font-medium"
                                      : "hover:bg-accent"
                                    }`}
                                >
                                  {name}
                                </button>
                              ))}
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>

                {/* Specialties Tab */}
                <TabsContent value="specialties" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="specialtyIds"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <SpecialtySelector
                            value={field.value}
                            onChange={field.onChange}
                            selectedProfessionId={form.watch("professionId")}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Work Preferences Tab */}
                <TabsContent value="work-preferences" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="preferredShiftType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Shift Type</FormLabel>
                        <FormControl>
                          <ButtonSelector
                            value={field.value}
                            onChange={field.onChange}
                            options={SHIFT_TYPES}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Locations Tab */}
                <TabsContent value="locations" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="defaultLocationName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default City</FormLabel>
                        <FormControl>
                          <ButtonSelector
                            value={field.value || ""}
                            onChange={field.onChange}
                            options={Object.fromEntries(
                              AVAILABLE_CITIES.map(city => [city.name, city.name])
                            )}
                            layout="grid"
                          />
                        </FormControl>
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
                </TabsContent>

                {/* Credentials Tab */}
                <TabsContent value="credentials" className="space-y-4 mt-4">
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
                    name="certifications"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Certifications</FormLabel>
                        <FormControl>
                          <Input {...field} type="text" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Security Tab */}
                <TabsContent value="security" className="space-y-4 mt-4">
                  <div className="space-y-4">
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
                  </div>
                </TabsContent>
              </Tabs>

              {/* Update the buttons section */}
              <div className="pt-6 space-x-2 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => form.reset()}
                  disabled={updateProfile.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  disabled={updateProfile.isPending}
                >
                  {updateProfile.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}