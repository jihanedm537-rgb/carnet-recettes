import ShoppingList from "@/components/ShoppingList";

export const metadata = { title: "Ma liste de courses" };

export default function CoursesPage() {
  return (
    <div className="paper" style={{ maxWidth: 760, margin: "0 auto" }}>
      <h1 style={{ fontSize: 50, textAlign: "center" }}>Ma liste de courses</h1>
      <ShoppingList />
    </div>
  );
}
