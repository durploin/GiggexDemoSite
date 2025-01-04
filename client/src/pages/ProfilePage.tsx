import { useState, useEffect, useCallback } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Search, X } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Command } from "cmdk";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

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

// Example hierarchical specialties
const MEDICAL_SPECIALTIES_HIERARCHY = {
  "Critical Care & Emergency": {
    "Critical Care": ["Medical ICU", "Surgical ICU", "Cardiac ICU"],
    "Emergency": ["Trauma", "General Emergency"]
  },
  "Surgery": {
    "General Surgery": ["Minimally Invasive", "Trauma Surgery"],
    "Specialized Surgery": ["Cardiovascular", "Neurosurgery", "Orthopedic"]
  },
  "Internal Medicine": {
    "General Medicine": ["Primary Care", "Hospital Medicine"],
    "Subspecialties": ["Cardiology", "Gastroenterology", "Pulmonology"]
  }
};

type SpecialtyType = {
  category: string;
  subcategory: string;
  specialty: string;
};

// Update the profile schema to include detailed name fields
const profileSchema = z.object({
  username: z.string().min(1, "Username is required"),
  email: z.string().min(1, "Email is required").email("Invalid email"),
  prefix: z.string().optional(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  suffix: z.string().optional(),
  goesBy: z.string().optional(),
  specialties: z.array(z.object({
    category: z.string(),
    subcategory: z.string(),
    specialty: z.string()
  })).default([]),
  yearsOfExperience: z.coerce.number().min(0, "Years of experience must be 0 or greater"),
  certifications: z.array(z.string()),
  defaultLocationName: z.string().min(1, "Please select a default location"),
  defaultRadius: z.coerce.number().min(1, "Radius must be at least 1 mile").default(50),
  preferredShiftType: z.enum(["all", "day", "night", "swing", "on_call", "rotating"]).default("all"),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(4, "Password must be at least 4 characters").optional(),
});

function SpecialtySelector({
  selectedSpecialties,
  onSpecialtyChange
}: {
  selectedSpecialties: SpecialtyType[];
  onSpecialtyChange: (specialties: SpecialtyType[]) => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SpecialtyType[]>([]);

  const isSpecialtySelected = useCallback((specialty: SpecialtyType) => {
    return selectedSpecialties.some(
      s =>
        s.category === specialty.category &&
        s.subcategory === specialty.subcategory &&
        s.specialty === specialty.specialty
    );
  }, [selectedSpecialties]);

  const handleSpecialtyToggle = useCallback((specialty: SpecialtyType, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const isSelected = isSpecialtySelected(specialty);
    if (isSelected) {
      onSpecialtyChange(selectedSpecialties.filter(
        s =>
          s.category !== specialty.category ||
          s.subcategory !== specialty.subcategory ||
          s.specialty !== specialty.specialty
      ));
    } else {
      onSpecialtyChange([...selectedSpecialties, specialty]);
    }
  }, [selectedSpecialties, onSpecialtyChange, isSpecialtySelected]);

  // Update search results when query changes
  useEffect(() => {
    if (!searchQuery) {
      setSearchResults([]);
      return;
    }

    const results = Object.entries(MEDICAL_SPECIALTIES_HIERARCHY).flatMap(([category, subcategories]) =>
      Object.entries(subcategories).flatMap(([subcategory, specialties]) =>
        specialties.filter(specialty =>
          specialty.toLowerCase().includes(searchQuery.toLowerCase()) ||
          category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          subcategory.toLowerCase().includes(searchQuery.toLowerCase())
        ).map(specialty => ({
          category,
          subcategory,
          specialty
        }))
      )
    );

    setSearchResults(results);
  }, [searchQuery]);

  return (
    <div className="space-y-4">
      {/* Selected Specialties */}
      {selectedSpecialties.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedSpecialties.map((specialty, index) => (
            <Badge
              key={index}
              variant="secondary"
              className="group cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
              onClick={(e) => handleSpecialtyToggle(specialty, e)}
            >
              {specialty.specialty}
              <X className="ml-1 h-3 w-3 group-hover:text-destructive-foreground" />
            </Badge>
          ))}
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <div className="flex items-center border rounded-md px-3 py-2 bg-background">
          <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          <input
            className="flex h-9 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
            placeholder="Search specialties..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {searchResults.length > 0 && (
          <Card className="absolute w-full z-10 top-full mt-1">
            <ScrollArea className="h-[300px]">
              <CardContent className="p-2">
                {searchResults.map((specialty, index) => (
                  <div
                    key={index}
                    className="flex items-center space-x-2 p-2 hover:bg-accent rounded-sm"
                    onClick={(e) => handleSpecialtyToggle(specialty, e)}
                  >
                    <Checkbox
                      checked={isSpecialtySelected(specialty)}
                      onCheckedChange={(checked) => {
                        if (checked !== "indeterminate") {
                          handleSpecialtyToggle(specialty);
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div className="flex flex-col">
                      <span className="font-medium">{specialty.specialty}</span>
                      <span className="text-xs text-muted-foreground">
                        {specialty.category} › {specialty.subcategory}
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </ScrollArea>
          </Card>
        )}
      </div>

      {/* Hierarchical View */}
      {!searchQuery && (
        <Card className="border">
          <CardContent className="p-4">
            <Accordion type="single" collapsible className="w-full">
              {Object.entries(MEDICAL_SPECIALTIES_HIERARCHY).map(([category, subcategories]) => (
                <AccordionItem key={category} value={category}>
                  <AccordionTrigger className="text-left px-4 hover:bg-accent/50 rounded-md">
                    {category}
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-6 pl-4">
                      {Object.entries(subcategories).map(([subcategory, specialties]) => (
                        <div key={subcategory}>
                          <h4 className="text-sm font-medium text-muted-foreground mb-2">
                            {subcategory}
                          </h4>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                            {specialties.map((specialty) => {
                              const specialtyObj = {
                                category,
                                subcategory,
                                specialty
                              };
                              const isSelected = isSpecialtySelected(specialtyObj);

                              return (
                                <div
                                  key={specialty}
                                  className="flex items-center space-x-2 p-2 hover:bg-accent/50 rounded-sm"
                                  onClick={(e) => handleSpecialtyToggle(specialtyObj, e)}
                                >
                                  <Checkbox
                                    checked={isSelected}
                                    onCheckedChange={(checked) => {
                                      if (checked !== "indeterminate") {
                                        handleSpecialtyToggle(specialtyObj);
                                      }
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                  <span className="text-sm">{specialty}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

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
  const [activeTab, setActiveTab] = useState("basic-info");

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      prefix: "",
      firstName: "",
      lastName: "",
      suffix: "",
      goesBy: "",
      specialties: [],
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
      preferredShiftType: "all",
      currentPassword: "",
      newPassword: "",
    },
  });

  useEffect(() => {
    if (user) {
      const specialties = Array.isArray(user.specialties)
        ? user.specialties.map(s => {
          if (typeof s === 'string') {
            return {
              category: 'Legacy',
              subcategory: 'General',
              specialty: s
            };
          }
          return s;
        })
        : [];

      form.reset({
        username: user.username,
        email: user.email || "",
        prefix: user.prefix || "",
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        suffix: user.suffix || "",
        goesBy: user.goesBy || "",
        specialties,
        yearsOfExperience: user.yearsOfExperience || 0,
        certifications: user.certifications || [],
        defaultLocationName: user.defaultLocationName || "",
        defaultRadius: user.defaultRadius || 50,
        preferredShiftType: (user.preferredShiftType as ProfileFormValues['preferredShiftType']) || "all",
        currentPassword: "",
        newPassword: "",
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
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardHeader>
          <CardTitle>Profile Settings</CardTitle>
        </CardHeader>
        <CardContent>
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
                    <div className="grid grid-cols-12 gap-4">
                      <div className="col-span-2">
                        <FormField
                          control={form.control}
                          name="prefix"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Prefix</FormLabel>
                              <FormControl>
                                <Select
                                  onValueChange={field.onChange}
                                  value={field.value}
                                >
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select prefix" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {["Dr.", "Mr.", "Mrs.", "Ms.", "Mx."].map(prefix => (
                                      <SelectItem key={prefix} value={prefix}>
                                        {prefix}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="col-span-4">
                        <FormField
                          control={form.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>First Name</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="col-span-4">
                        <FormField
                          control={form.control}
                          name="lastName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Last Name</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="col-span-2">
                        <FormField
                          control={form.control}
                          name="suffix"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Suffix</FormLabel>
                              <FormControl>
                                <Input {...field} placeholder="Jr., Sr., III" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="goesBy"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Goes By</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="Preferred name or nickname" />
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
                    </div>
                  </div>
                </TabsContent>

                {/* Specialties Tab */}
                <TabsContent value="specialties" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="specialties"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <SpecialtySelector
                            selectedSpecialties={field.value}
                            onSpecialtyChange={field.onChange}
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
                            {["all", "day", "night", "swing", "on_call", "rotating"].map(type => (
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
                </TabsContent>

                {/* Locations Tab */}
                <TabsContent value="locations" className="space-y-4 mt-4">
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

              <div className="pt-6 space-x-2 flex justify-end">
                <Button
                  variant="outline"
                  onClick={() => setActiveTab("basic-info")}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="secondary"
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