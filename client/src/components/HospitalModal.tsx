import { Dialog, DialogContent } from "@/components/ui/dialog";

export default function HospitalModal({ hospitalId, isOpen, onClose }) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <div className="text-sm">Debug Data: hospitalId: {hospitalId}</div>

        <div>
          <h3>About</h3>
          <p className="text-muted-foreground">No description available.</p>
        </div>

        <div>
          <h3>Reviews</h3>
          <p className="text-muted-foreground">No reviews yet</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}