import { type ReactNode } from "react";
import { X } from "lucide-react";
import Button from "./button";
interface ModalProps {
    title: string;
    onClose: () => void;
    children: ReactNode;
    size?: "sm" | "md" | "lg";
}

const sizes = { sm: "max-w-xs", md: "max-w-sm", lg: "max-w-lg" };

export default function Modal({ title, onClose, children, size = "md" }: ModalProps) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
            onClick={onClose}
        >
            <div
                className={`w-full ${sizes[size]} max-h-[85vh] overflow-y-auto bg-white rounded-2xl shadow-xl p-5`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-slate-800">{title}</h2>
                    <Button variant="icon" aria-label="Tutup" onClick={onClose}>
                        <X className="w-4 h-4" />
                    </Button>
                </div>
                {children}
            </div>
        </div>
    );
}


