import Button from "@mui/material/Button";
import Add from "@mui/icons-material/Add";
import Link from "@mui/icons-material/Link";

interface WelcomePanelProps {
    onNewRecipe: () => void;
    onImport: () => void;
    parseEnabled: boolean;
}

export function WelcomePanel({ onNewRecipe, onImport, parseEnabled }: WelcomePanelProps) {
    return (
        <section className="studio-console">
            <div className="studio-screen">
                <small>FK–01 / IKAWA HOME</small>
                <h1>Roast profile</h1>
                <p>Start from a recipe or import an IKAWA link to edit temperature and airflow.</p>
                <svg aria-hidden="true" viewBox="0 0 300 94" fill="none">
                    <path d="M1 88H299 M1 64H299 M1 40H299 M1 16H299"
                        stroke="#ffffff" strokeOpacity=".12" strokeDasharray="2 4" />
                    <path d="M1 84C37 84 41 54 74 46S124 36 156 33S222 22 249 10L282 83H299"
                        stroke="#ff733c" strokeWidth="2.5" />
                    {[[74,46],[156,33],[249,10],[282,83]].map(([x,y]) =>
                        <circle key={x} cx={x} cy={y} r="4" fill="#222420" stroke="#ff733c" strokeWidth="2" />
                    )}
                </svg>
            </div>
            <div className="studio-keys">
                <Button startIcon={<Add />} onClick={onNewRecipe}>New recipe</Button>
                <Button startIcon={<Link />} onClick={onImport} disabled={!parseEnabled}>Import IKAWA link</Button>
            </div>
            <p>Converting a Pro profile to Home can reduce the number of points. Check the curve before sending.</p>
        </section>
    );
}
