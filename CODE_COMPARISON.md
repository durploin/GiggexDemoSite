# Profession vs City Selection Code Comparison

## 1. Database Schema

### Cities Table
```sql
CREATE TABLE cities (
    id integer NOT NULL,
    name text NOT NULL,
    location jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```

### Professions Table
```sql
CREATE TABLE professions (
    id integer NOT NULL,
    name text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
```

## 2. Data Loading (from ProfilePage.tsx)

### City Data Loading
```typescript
// City data loading with React Query
const { data: cities = [], isLoading: isLoadingCities } = useQuery<City[]>({
  queryKey: ['/api/cities'],
});

// City type definition
interface City {
  id: number;
  name: string;
  location: {
    lat: number;
    lng: number;
  };
}
```

### Profession Data Loading
```typescript
// Profession data is hardcoded in the component
const PROFESSIONS = {
  1: "Nurse Practitioner",
  2: "Physician",
  3: "Physician Assistant", 
  4: "Allied Health",
  5: "Registered Nurse",
  6: "Medical Technologist"
};

// Used in form initialization
const form = useForm<z.infer<typeof profileSchema>>({
  resolver: zodResolver(profileSchema),
  defaultValues: {
    professionId: 5, // Default to Registered Nurse
    // ... other fields
  }
});
```

## 3. UI Components (from ProfilePage.tsx)

### Profession Selection UI
```typescript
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
              onClick={() => field.onChange(Number(id))}
              className={`w-full text-left px-2 py-1 text-xs transition-colors ${
                field.value === Number(id)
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
```

### City Selection UI
```typescript
<FormField
  control={form.control}
  name="preferred_city_id"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Default City</FormLabel>
      <FormControl>
        <div className="grid grid-cols-3 gap-2">
          {cities.map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => field.onChange(city.id)}
              className={`w-full text-left px-2 py-1 text-xs transition-colors ${
                field.value === city.id
                  ? "bg-primary/25 text-primary font-medium"
                  : "hover:bg-accent"
              }`}
            >
              {city.name}
            </button>
          ))}
        </div>
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

## 4. Form Data Submission

Both fields are submitted together when the form is saved:

```typescript
const updateProfile = useMutation({
  mutationFn: async (values: z.infer<typeof profileSchema>) => {
    const response = await fetch("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        specialtyIds,
        shiftTypeIds,
        preferred_city_id: values.preferred_city_id || null,
      }),
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    return response.json();
  },
  onSuccess: (data) => {
    queryClient.setQueryData(['/api/user/profile'], data);
    queryClient.invalidateQueries({ queryKey: ['/api/user'] });
    toast({
      title: "Success",
      description: "Profile updated successfully",
    });
  },
});
```

## Key Differences:

1. Data Source:
   - Professions: Hardcoded object (PROFESSIONS)
   - Cities: Loaded dynamically via API (/api/cities)

2. Data Structure:
   - Professions: Simple id -> name mapping
   - Cities: Complex objects with location data

3. Form Integration:
   - Both use the same form control pattern
   - Both use the same button grid layout
   - Both have identical selection behavior and styling

The UI/UX implementation is identical between the two, with the only real difference being how the data is sourced (static vs API).
