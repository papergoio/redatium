import subprocess

def install_specific_packages(project_name):
    csproj_file = f"{project_name}.csproj"
    packages = [
        "Nbg.NetCore.DatabaseService",
        "Nbg.NetCore.AutocodeDbOperations",
        "Nbg.AspNetCore.Dapper",
        "Nbg.NetCore.Data"
    ]

    for package in packages:
        # Add --prerelease only for the prerelease package
        if package == "Nbg.NetCore.AutocodeDbOperations":
            cmd = [
                "dotnet", "add", csproj_file, "package", package, "--prerelease"
            ]
        else:
            cmd = [
                "dotnet", "add", csproj_file, "package", package
            ]
        print(f"Installing {package} ...")
        subprocess.run(cmd, check=True)
    print("All packages installed.")

if __name__ == "__main__":
    project_name = "Redatium.Api"   # Change if your project folder is different
    install_specific_packages(project_name)
