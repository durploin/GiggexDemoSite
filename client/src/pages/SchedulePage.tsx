import { useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import googleCalendarPlugin from '@fullcalendar/google-calendar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export default function SchedulePage() {
  const [view, setView] = useState<'dayGridMonth' | 'timeGridWeek' | 'timeGridDay'>('dayGridMonth');

  return (
    <div className="container mx-auto py-6 space-y-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-semibold">My Schedule</h1>
            <div className="flex items-center gap-4">
              <Select
                value={view}
                onValueChange={(value: any) => setView(value)}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Select view" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dayGridMonth">Month</SelectItem>
                  <SelectItem value="timeGridWeek">Week</SelectItem>
                  <SelectItem value="timeGridDay">Day</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => {
                  // TODO: Implement Google Calendar sync
                  console.log('Sync with Google Calendar');
                }}
              >
                Sync with Google Calendar
              </Button>
            </div>
          </div>
          
          <div className="h-[800px]">
            <FullCalendar
              plugins={[
                dayGridPlugin,
                timeGridPlugin,
                interactionPlugin,
                googleCalendarPlugin
              ]}
              initialView={view}
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: ''
              }}
              editable={true}
              selectable={true}
              selectMirror={true}
              dayMaxEvents={true}
              weekends={true}
              // TODO: Add Google Calendar API key and calendar ID
              // googleCalendarApiKey: 'YOUR_GOOGLE_CALENDAR_API_KEY',
              // events: {
              //   googleCalendarId: 'YOUR_CALENDAR_ID'
              // }
              select={(info) => {
                // TODO: Handle date selection
                console.log('Date selected:', info);
              }}
              eventClick={(info) => {
                // TODO: Handle event click
                console.log('Event clicked:', info);
              }}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
