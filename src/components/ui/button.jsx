import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-300",
  {
    variants: {
      variant: {
        default: "btn-color-flow h-10 px-4 text-white shadow-[0_5px_14px_-6px_hsl(226_62%_40%_/_0.55)] hover:shadow-[0_9px_22px_-8px_hsl(174_58%_35%_/_0.55)] [&:hover_svg]:translate-x-0.5",
        destructive:
          "h-10 bg-destructive px-4 text-destructive-foreground shadow-sm hover:bg-[hsl(350_72%_43%)] hover:shadow-[0_8px_18px_-8px_hsl(350_67%_45%_/_0.5)]",
        outline:
          "border border-input bg-white px-4 text-foreground shadow-sm hover:border-[hsl(174_48%_55%)] hover:bg-[linear-gradient(110deg,hsl(226_85%_96%),hsl(174_65%_94%))] hover:text-[hsl(174_58%_26%)] hover:shadow-[0_6px_16px_-10px_hsl(174_58%_35%_/_0.45)]",
        secondary:
          "border border-transparent bg-secondary px-4 text-secondary-foreground shadow-sm hover:border-[hsl(174_45%_82%)] hover:bg-[linear-gradient(110deg,hsl(226_85%_94%),hsl(174_55%_91%))] hover:text-[hsl(174_58%_26%)]",
        ghost:
          "px-3 hover:bg-[linear-gradient(110deg,hsl(226_85%_95%),hsl(174_58%_92%))] hover:text-[hsl(174_58%_26%)]",
        link: "px-1 text-primary underline-offset-4 hover:text-[hsl(174_58%_30%)] hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const Button = ({ ref, className, variant, size, asChild = false, ...props }) => {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
};
Button.displayName = "Button";

export { Button, buttonVariants };
